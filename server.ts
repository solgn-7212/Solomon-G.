import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BOOTSTRAPPED_ADMIN_EMAIL = 'solgn721@gmail.com';
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const MAX_RECIPIENTS_PER_BATCH = 50;

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

function readFirebaseConfig(): FirebaseAppletConfig {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      projectId: typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '',
      firestoreDatabaseId:
        typeof parsed.firestoreDatabaseId === 'string'
          ? parsed.firestoreDatabaseId.trim()
          : '(default)',
    };
  } catch {
    return {};
  }
}

const FIREBASE_CONFIG = readFirebaseConfig();
const FIREBASE_API_KEY = FIREBASE_CONFIG.apiKey || '';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHeaderControls(value: string): string {
  return value.replace(/[\r\n\0]+/g, ' ').trim();
}

function buildBranaHtmlEmail(params: {
  recipientName?: string;
  subject: string;
  text: string;
}): string {
  const safeSubject = escapeHtml(params.subject);
  const safeGreeting = params.recipientName
    ? `ሰላም ${escapeHtml(params.recipientName)}፣`
    : 'ሰላም ውድ የሰንበት ትምህርት ቤት ተማሪ፣';
  const paragraphs = params.text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px 0;line-height:1.65;">${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
    .join('');

  return `<!doctype html>
<html lang="am">
  <body style="margin:0;padding:24px;background:#F3E7C9;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1F1915;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#FFFDF7;border:2px solid #8B1E1E;border-radius:8px;overflow:hidden;">
      <tr>
        <td style="background:#0B53A6;color:#FFFFFF;padding:18px 24px;border-bottom:3px solid #C9973E;">
          <div style="font-size:12px;color:#FDE68A;font-weight:700;">❖ ደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት ❖</div>
          <div style="font-size:18px;font-weight:700;margin-top:4px;">${safeSubject}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;font-size:14px;">
          <p style="margin:0 0 14px 0;font-weight:700;color:#0B53A6;">${safeGreeting}</p>
          ${paragraphs}
          <hr style="border:none;border-top:1px solid #DFCFAF;margin:20px 0;" />
          <p style="margin:0;font-size:12px;color:#5C4E3D;">
            ይህ መልእክት ከደብረ ታቦር ቅዱስ ሚካኤል ካቴድራል ሰንበት ትምህርት ቤት አስተዳደር በራስ-ሰር የተላከ ነው።
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || '587') || 587;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const from = stripHeaderControls(process.env.SMTP_FROM || user || 'noreply@sunday-school.local');
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const configured = Boolean(host && user && pass);
  return { host, port, user, pass, from, secure, configured };
}

interface VerifiedFirebaseUser {
  localId: string;
  email: string;
  idToken: string;
}

async function verifyFirebaseIdToken(req: Request): Promise<VerifiedFirebaseUser | null> {
  if (!FIREBASE_API_KEY) return null;
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.localId || !user.email || !user.emailVerified) {
      return null;
    }
    return { localId: user.localId, email: user.email, idToken };
  } catch {
    return null;
  }
}

async function verifyAdminBearerToken(req: Request): Promise<VerifiedFirebaseUser | null> {
  const user = await verifyFirebaseIdToken(req);
  if (!user) return null;
  if (user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return user;
  }
  return null;
}

interface OutgoingEmailInput {
  to?: unknown;
  studentName?: unknown;
  subject?: unknown;
  text?: unknown;
}

async function createApp() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '150kb' }));

  app.get('/api/notifications/email-status', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(401).json({ error: 'Unauthorized: verified admin token required.' });
      return;
    }
    const smtp = getSmtpConfig();
    res.json({
      configured: smtp.configured,
      fromAddress: smtp.configured ? smtp.from : '',
      host: smtp.configured ? smtp.host : '',
    });
  });

  app.post('/api/notifications/send-email', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(401).json({ error: 'Unauthorized: verified admin token required.' });
      return;
    }

    const body = req.body as { messages?: unknown };
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Request must include a non-empty messages array.' });
      return;
    }
    if (body.messages.length > MAX_RECIPIENTS_PER_BATCH) {
      res.status(400).json({
        error: `Maximum ${MAX_RECIPIENTS_PER_BATCH} recipients allowed per batch.`,
      });
      return;
    }

    const sanitizedMessages: Array<{
      to: string;
      studentName: string;
      subject: string;
      text: string;
    }> = [];

    for (const rawItem of body.messages as OutgoingEmailInput[]) {
      const to = stripHeaderControls(typeof rawItem?.to === 'string' ? rawItem.to : '').toLowerCase();
      const studentName = stripHeaderControls(
        typeof rawItem?.studentName === 'string' ? rawItem.studentName : ''
      ).slice(0, 120);
      const subject = stripHeaderControls(
        typeof rawItem?.subject === 'string' ? rawItem.subject : ''
      ).slice(0, 200);
      const text = (typeof rawItem?.text === 'string' ? rawItem.text : '').trim().slice(0, 4000);

      if (!EMAIL_REGEX.test(to)) {
        res.status(400).json({ error: `Invalid recipient email address: ${to || '(empty)'}` });
        return;
      }
      if (subject.length < 2 || text.length < 4) {
        res.status(400).json({ error: 'Each email must include a valid subject and message body.' });
        return;
      }
      sanitizedMessages.push({ to, studentName, subject, text });
    }

    const smtp = getSmtpConfig();
    if (!smtp.configured) {
      res.json({
        ok: true,
        mode: 'logged_no_smtp' as const,
        results: sanitizedMessages.map((m) => ({
          to: m.to,
          status: 'logged_no_smtp' as const,
          detail: 'SMTP credentials not configured in environment; logged cleanly in audit outbox.',
        })),
      });
      return;
    }

    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });

    const results: Array<{
      to: string;
      status: 'sent' | 'failed';
      detail: string;
    }> = [];

    for (const msg of sanitizedMessages) {
      try {
        const info = await transporter.sendMail({
          from: smtp.from,
          to: msg.to,
          subject: msg.subject,
          text: msg.text,
          html: buildBranaHtmlEmail({
            recipientName: msg.studentName,
            subject: msg.subject,
            text: msg.text,
          }),
        });
        results.push({
          to: msg.to,
          status: 'sent',
          detail: info.messageId || 'Dispatched via SMTP',
        });
      } catch (err) {
        results.push({
          to: msg.to,
          status: 'failed',
          detail: err instanceof Error ? err.message : 'SMTP delivery failed',
        });
      }
    }

    res.json({
      ok: true,
      mode: 'smtp' as const,
      results,
    });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response, next: NextFunction) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        next();
      }
    });
  }

  const port = Number(process.env.PORT || '3000') || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
