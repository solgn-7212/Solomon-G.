import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  CLASS_LEVEL_LABELS,
  getSubjectLabel,
  getSubjectsForClass,
  getSubjectShortLabel,
  normalizeClassLevel,
} from '../data/educationCurriculum';
import {
  AgeGroup,
  AttendanceRecord,
  CertificateType,
  ClassLevelKey,
  ClassRankEntry,
  ContributionCategory,
  ContributionPaymentMethod,
  DocumentCategory,
  LibraryDocument,
  MemberContribution,
  StudentAccount,
  StudentAnnualResult,
  StudentCertificate,
  StudentStudyMode,
  Teaching,
} from '../types';

const PAGE_WIDTH_PX = 1240;
const PAGE_HEIGHT_PX = 1754;
const MARGIN_X = 96;
const CONTENT_WIDTH = PAGE_WIDTH_PX - MARGIN_X * 2;
const TOP_SAFE_Y = 120;
const BOTTOM_SAFE_Y = PAGE_HEIGHT_PX - 110;

const ETHIOPIC_FONT_STACK =
  '"Menbere", "Abyssinica SIL", "Ethiopia Jiret", "WashRa", Georgia, serif';

const CATEGORY_LABELS_AM: Record<DocumentCategory, string> = {
  spiritual_teaching: 'መንፈሳዊ ትምህርቶች',
  liturgical_guide: 'የቅዳሴ እና ጸሎት መመሪያ',
  historical_text: 'የታሪክ ሰነዶች',
};

function safePdfFilename(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_');
  const base = cleaned.slice(0, 64) || 'debre_tabor_document';
  return `${base}.pdf`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const rawParagraphs = text.replace(/\r\n/g, '\n').split('\n');

  for (const rawPara of rawParagraphs) {
    const para = rawPara.trim();
    if (!para) {
      lines.push('');
      continue;
    }

    const words = para.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else if (!current) {
        // Hard-break an overly long token without spaces
        let chunk = '';
        for (const ch of Array.from(word)) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        lines.push(current);
        current = word;
      }
    }

    if (current) {
      lines.push(current);
    }
  }

  return lines;
}

interface TextBlock {
  kind: 'heading' | 'body' | 'spacer';
  text: string;
}

function parseBodyBlocks(bodyText: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  const paragraphs = bodyText.replace(/\r\n/g, '\n').split('\n');
  for (const raw of paragraphs) {
    const trimmed = raw.trim();
    if (!trimmed) {
      blocks.push({ kind: 'spacer', text: '' });
      continue;
    }
    const isHeading =
      trimmed.startsWith('❖') ||
      trimmed.startsWith('#') ||
      /^[፩፪፫፬፭፮፯፰፱፲]+\./.test(trimmed) ||
      /^\d+\./.test(trimmed);
    blocks.push({
      kind: isHeading ? 'heading' : 'body',
      text: trimmed.replace(/^#+\s*/, ''),
    });
  }
  return blocks;
}

function drawPageChrome(
  ctx: CanvasRenderingContext2D,
  headerLabel: string,
  pageIndex: number
) {
  // Aged Ivory Parchment Base
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(0, 0, PAGE_WIDTH_PX, PAGE_HEIGHT_PX);

  // Outer Royal Blue Frame
  ctx.strokeStyle = '#183A66';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, PAGE_WIDTH_PX - 84, PAGE_HEIGHT_PX - 84);

  // Inner Crimson Rubric Frame
  ctx.strokeStyle = 'rgba(139, 30, 30, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(52, 52, PAGE_WIDTH_PX - 104, PAGE_HEIGHT_PX - 104);

  // Subtle Running Header on pages 2+
  if (pageIndex > 0) {
    ctx.fillStyle = '#8B1E1E';
    ctx.font = `600 18px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(`❖ ${headerLabel} ❖`, MARGIN_X, 92);

    ctx.strokeStyle = '#DFCFAF';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, 106);
    ctx.lineTo(PAGE_WIDTH_PX - MARGIN_X, 106);
    ctx.stroke();
  }
}

function stampFooter(
  ctx: CanvasRenderingContext2D,
  pageNumber: number,
  totalPages: number
) {
  const footerLineY = PAGE_HEIGHT_PX - 88;
  ctx.strokeStyle = '#DFCFAF';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, footerLineY);
  ctx.lineTo(PAGE_WIDTH_PX - MARGIN_X, footerLineY);
  ctx.stroke();

  ctx.fillStyle = '#5C4E3D';
  ctx.font = `500 18px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(
    'የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት · ዲጂታል የሰነድ ማህደር',
    MARGIN_X,
    footerLineY + 26
  );

  const pageLabel = `ገጽ ${pageNumber} ከ ${totalPages}`;
  const labelWidth = ctx.measureText(pageLabel).width;
  ctx.fillStyle = '#183A66';
  ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(pageLabel, PAGE_WIDTH_PX - MARGIN_X - labelWidth, footerLineY + 26);
}

interface PdfExportPayload {
  titleAm: string;
  titleEn?: string;
  kickerLabel: string;
  metaLine: string;
  summaryAm?: string;
  contentAm: string;
}

async function generateBranaPdfFromPayload(payload: PdfExportPayload): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts if font readiness rejects
    }
  }

  const pages: HTMLCanvasElement[] = [];

  const createCanvasPage = (pageIndex: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_WIDTH_PX;
    canvas.height = PAGE_HEIGHT_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('የPDF ገጽ ማዘጋጀት አልተቻለም።');
    }
    drawPageChrome(ctx, payload.titleAm, pageIndex);
    return { canvas, ctx };
  };

  let { canvas: currentCanvas, ctx } = createCanvasPage(0);
  pages.push(currentCanvas);
  let cursorY = 104;

  // --- First Page Manuscript Letterhead ---
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 20px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('❖ በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ ❖', MARGIN_X, cursorY);
  cursorY += 36;

  ctx.fillStyle = '#183A66';
  ctx.font = `700 24px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት', MARGIN_X, cursorY);
  cursorY += 40;

  ctx.fillStyle = '#8B1E1E';
  ctx.font = `600 19px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(`❖ ${payload.kickerLabel} ❖`, MARGIN_X, cursorY);
  cursorY += 36;

  // Title
  ctx.fillStyle = '#1F1915';
  ctx.font = `700 34px ${ETHIOPIC_FONT_STACK}`;
  const titleLines = wrapTextLines(ctx, payload.titleAm, CONTENT_WIDTH);
  for (const line of titleLines) {
    ctx.fillText(line, MARGIN_X, cursorY);
    cursorY += 46;
  }

  if (payload.titleEn && payload.titleEn.trim() && payload.titleEn.trim() !== payload.titleAm.trim()) {
    ctx.fillStyle = '#5C4E3D';
    ctx.font = `600 20px ${ETHIOPIC_FONT_STACK}`;
    const enLines = wrapTextLines(ctx, payload.titleEn.trim(), CONTENT_WIDTH);
    for (const line of enLines) {
      ctx.fillText(line, MARGIN_X, cursorY);
      cursorY += 28;
    }
  }

  cursorY += 6;
  ctx.fillStyle = '#4A3E31';
  ctx.font = `600 19px ${ETHIOPIC_FONT_STACK}`;
  const metaLines = wrapTextLines(ctx, payload.metaLine, CONTENT_WIDTH);
  for (const line of metaLines) {
    ctx.fillText(line, MARGIN_X, cursorY);
    cursorY += 28;
  }

  cursorY += 8;
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, cursorY);
  ctx.lineTo(PAGE_WIDTH_PX - MARGIN_X, cursorY);
  ctx.stroke();
  cursorY += 22;

  // Summary Box
  if (payload.summaryAm && payload.summaryAm.trim()) {
    ctx.font = `600 21px ${ETHIOPIC_FONT_STACK}`;
    const summaryText = `ማጠቃለያ፡ ${payload.summaryAm.trim()}`;
    const summaryLines = wrapTextLines(ctx, summaryText, CONTENT_WIDTH - 48);
    const boxHeight = summaryLines.length * 32 + 34;

    ctx.fillStyle = '#FBF4E2';
    ctx.fillRect(MARGIN_X, cursorY, CONTENT_WIDTH, boxHeight);
    ctx.strokeStyle = '#DFCFAF';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(MARGIN_X, cursorY, CONTENT_WIDTH, boxHeight);

    ctx.fillStyle = '#2C241E';
    let boxY = cursorY + 18;
    for (const sLine of summaryLines) {
      ctx.fillText(sLine, MARGIN_X + 24, boxY);
      boxY += 32;
    }
    cursorY += boxHeight + 28;
  }

  // Body Blocks Pagination
  const blocks = parseBodyBlocks(payload.contentAm);

  const ensureSpace = (neededHeight: number) => {
    if (cursorY + neededHeight > BOTTOM_SAFE_Y) {
      const nextPageIdx = pages.length;
      const created = createCanvasPage(nextPageIdx);
      currentCanvas = created.canvas;
      ctx = created.ctx;
      ctx.textBaseline = 'top';
      pages.push(currentCanvas);
      cursorY = TOP_SAFE_Y + 12;
    }
  };

  for (const block of blocks) {
    if (block.kind === 'spacer') {
      cursorY += 16;
      continue;
    }

    if (block.kind === 'heading') {
      ctx.font = `700 24px ${ETHIOPIC_FONT_STACK}`;
      const wrapped = wrapTextLines(ctx, block.text, CONTENT_WIDTH);
      ensureSpace(wrapped.length * 36 + 14);
      cursorY += 6;
      ctx.fillStyle = '#183A66';
      for (const line of wrapped) {
        ensureSpace(36);
        ctx.fillText(line, MARGIN_X, cursorY);
        cursorY += 36;
      }
      cursorY += 6;
    } else {
      ctx.font = `400 22px ${ETHIOPIC_FONT_STACK}`;
      const wrapped = wrapTextLines(ctx, block.text, CONTENT_WIDTH);
      ctx.fillStyle = '#1F1915';
      for (const line of wrapped) {
        ensureSpace(34);
        ctx.fillStyle = '#1F1915';
        ctx.font = `400 22px ${ETHIOPIC_FONT_STACK}`;
        ctx.fillText(line, MARGIN_X, cursorY);
        cursorY += 34;
      }
      cursorY += 10;
    }
  }

  // Stamp Page Numbers & Footers Across All Pages
  const totalPages = pages.length;
  pages.forEach((canvas, idx) => {
    const pageCtx = canvas.getContext('2d');
    if (pageCtx) {
      pageCtx.textBaseline = 'top';
      stampFooter(pageCtx, idx + 1, totalPages);
    }
  });

  // Assemble Multi-Page A4 PDF
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });

  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, index) => {
    if (index > 0) {
      pdf.addPage();
    }
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
  });

  pdf.save(safePdfFilename(payload.titleAm));
}

export async function downloadLibraryDocumentPdf(docItem: LibraryDocument): Promise<void> {
  const catLabel = CATEGORY_LABELS_AM[docItem.category] || 'ዲጂታል ሰነድ';
  const classLabel = CLASS_LEVEL_LABELS[docItem.classLevel || 'all'] || 'ለሁሉም ክፍሎች';
  const metaParts = [
    `አዘጋጅ፡ ${docItem.authorName}`,
    `ክፍል፡ ${classLabel}`,
    `ዘመን፡ ${docItem.publishedYear}`,
  ];
  if (docItem.sourceLabel) {
    metaParts.push(`ምንጭ፡ ${docItem.sourceLabel}`);
  }

  await generateBranaPdfFromPayload({
    titleAm: docItem.titleAm,
    titleEn: docItem.titleEn,
    kickerLabel: `${catLabel} · የሰነድ ማህደር`,
    metaLine: metaParts.join('  ·  '),
    summaryAm: docItem.summaryAm,
    contentAm: docItem.contentAm,
  });
}

export async function downloadTeachingPdf(teaching: Teaching): Promise<void> {
  const classLabel = CLASS_LEVEL_LABELS[teaching.classLevel || 'all'] || 'ለሁሉም ክፍሎች';
  const subjectLabel = teaching.subject ? getSubjectLabel(teaching.subject) : 'መንፈሳዊ ትምህርት';
  const metaParts = [
    `አዘጋጅ፡ ${teaching.authorName}`,
    `ክፍል፡ ${classLabel}`,
    `ቀን፡ ${teaching.publishedDate}`,
  ];

  await generateBranaPdfFromPayload({
    titleAm: teaching.titleAm,
    titleEn: teaching.titleEn,
    kickerLabel: `${subjectLabel} · መንፈሳዊ ትምህርት`,
    metaLine: metaParts.join('  ·  '),
    summaryAm: teaching.summaryAm,
    contentAm: teaching.bodyAm,
  });
}

const CERT_TYPE_LABELS: Record<CertificateType, string> = {
  promotion: 'የክፍል ዝውውር እና የምስክር ወረቀት',
  completion: 'የትምህርት ማጠናቀቂያ ምስክር ወረቀት',
  excellence: 'የላቀ ውጤት የክብር ምስክር ወረቀት',
  service: 'የመንፈሳዊ አገልግሎት ምስክር ወረቀት',
};

const TARGET_LEVEL_LABELS: Record<string, string> = {
  ...CLASS_LEVEL_LABELS,
  graduated: 'የራብዓይ ክፍል ተመራቂ (ምረቃ)',
};

export async function downloadCertificatePdf(cert: StudentCertificate): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed
    }
  }

  const W = 1754;
  const H = 1240;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('የሰርተፊኬት ገጽ ማዘጋጀት አልተቻለም።');

  // Ivory parchment background
  ctx.fillStyle = '#FFFDF6';
  ctx.fillRect(0, 0, W, H);

  // Subtle parchment corner tint
  ctx.fillStyle = '#FBF4E2';
  ctx.fillRect(58, 58, W - 116, H - 116);
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(88, 88, W - 176, H - 176);

  // Outer Royal Blue frame
  ctx.strokeStyle = '#183A66';
  ctx.lineWidth = 6;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  // Burnished Gold frame
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 3;
  ctx.strokeRect(62, 62, W - 124, H - 124);

  // Inner Crimson Rubric border
  ctx.strokeStyle = '#8B1E1E';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(74, 74, W - 148, H - 148);

  // Corner gold diamonds
  const drawCornerDiamond = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#C9973E';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeStyle = '#8B1E1E';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.restore();
  };
  drawCornerDiamond(62, 62);
  drawCornerDiamond(W - 62, 62);
  drawCornerDiamond(62, H - 62);
  drawCornerDiamond(W - 62, H - 62);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const cx = W / 2;

  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 22px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('❖ በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ ❖', cx, 118);

  ctx.fillStyle = '#183A66';
  ctx.font = `700 32px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት', cx, 162);

  ctx.fillStyle = '#5C4E3D';
  ctx.font = `600 18px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('DEBRE TABOR KIDUS MIKAEL SUNDAY SCHOOL · OFFICIAL CERTIFICATE', cx, 208);

  // Divider line
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 380, 250);
  ctx.lineTo(cx + 380, 250);
  ctx.stroke();

  // Certificate Title
  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 40px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(CERT_TYPE_LABELS[cert.certType] || CERT_TYPE_LABELS.promotion, cx, 276);

  ctx.fillStyle = '#4A3E31';
  ctx.font = `600 22px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('ይህ የምስክር ወረቀት በክብር የተሰጠው ለተማሪ፡', cx, 344);

  // Student Full Name
  ctx.fillStyle = '#183A66';
  ctx.font = `700 46px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(cert.studentName, cx, 392);

  // Underline under name
  ctx.strokeStyle = '#DFCFAF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 320, 456);
  ctx.lineTo(cx + 320, 456);
  ctx.stroke();

  if (cert.baptismalName) {
    ctx.fillStyle = '#8B1E1E';
    ctx.font = `600 24px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(`የክርስትና ስም፡ ${cert.baptismalName}`, cx, 474);
  }

  // Body Proclamation
  const fromLabel = CLASS_LEVEL_LABELS[cert.fromClassLevel] || cert.fromClassLevel;
  const toLabel = TARGET_LEVEL_LABELS[cert.toClassLevel] || cert.toClassLevel;

  const bodyText =
    cert.toClassLevel === 'graduated'
      ? `በ ${cert.academicYear} የትምህርት ዘመን የ ${fromLabel} መንፈሳዊ ትምህርትና ሥነ-ምግባር መርሐግብርን በትጋት አጠናቀው በአማካይ ${cert.averageScore}/100 ውጤት ወደ ${toLabel} ማዕረግ በክብር መብቃታቸውን ይህ ኦፊሴላዊ የምስክር ወረቀት ያረጋግጣል።`
      : `በ ${cert.academicYear} የትምህርት ዘመን በ ${fromLabel} የተሰጠውን መንፈሳዊ ትምህርትና ፈተና በትጋት አጠናቀው በአማካይ ${cert.averageScore}/100 ውጤት ወደ ${toLabel} መዛወራቸውን ይህ ኦፊሴላዊ የምስክር ወረቀት ያረጋግጣል።`;

  ctx.fillStyle = '#1F1915';
  ctx.font = `500 24px ${ETHIOPIC_FONT_STACK}`;
  const bodyLines = wrapTextLines(ctx, bodyText, W - 360);
  let by = 540;
  for (const line of bodyLines) {
    ctx.fillText(line, cx, by);
    by += 38;
  }

  // Summary Info Strip
  const boxY = Math.max(by + 28, 700);
  ctx.fillStyle = '#FBF4E2';
  ctx.fillRect(190, boxY, W - 380, 108);
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(190, boxY, W - 380, 108);

  const colW = (W - 380) / 3;
  const drawStat = (idx: number, label: string, val: string) => {
    const sx = 190 + colW * idx + colW / 2;
    ctx.fillStyle = '#6E5D48';
    ctx.font = `600 18px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(label, sx, boxY + 20);
    ctx.fillStyle = '#183A66';
    ctx.font = `700 24px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(val, sx, boxY + 54);
  };
  drawStat(0, 'አማካይ ውጤት', `${cert.averageScore} / 100`);
  drawStat(1, 'ደረጃ / ማዕረግ', cert.rankLabel || 'በክብር የተዛወረ');
  drawStat(2, 'የምስክር ኮድ', cert.certificateCode);

  if (cert.remarks) {
    ctx.fillStyle = '#5C4E3D';
    ctx.font = `500 19px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(`ማሳሰቢያ፡ ${cert.remarks}`, cx, boxY + 132);
  }

  // Signatures Row
  const sigY = H - 230;
  ctx.textAlign = 'left';
  ctx.strokeStyle = '#7A6A56';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(220, sigY);
  ctx.lineTo(580, sigY);
  ctx.moveTo(W - 580, sigY);
  ctx.lineTo(W - 220, sigY);
  ctx.stroke();

  ctx.fillStyle = '#1F1915';
  ctx.font = `700 20px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(`የትምህርት ክፍል / አጽዳቂ፡ ${cert.issuedByName}`, 220, sigY + 16);
  ctx.textAlign = 'right';
  ctx.fillText(`የተሰጠበት ቀን፡ ${cert.issuedDate}`, W - 220, sigY + 16);

  // Center Gold Seal Circle
  ctx.textAlign = 'center';
  ctx.beginPath();
  ctx.arc(cx, sigY - 12, 46, 0, Math.PI * 2);
  ctx.fillStyle = '#FBF4E2';
  ctx.fill();
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, sigY - 12, 38, 0, Math.PI * 2);
  ctx.strokeStyle = '#8B1E1E';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 15px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('ቅዱስ ሚካኤል', cx, sigY - 26);
  ctx.fillStyle = '#183A66';
  ctx.font = `600 13px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('ሰንበት ት/ቤት', cx, sigY - 4);

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  pdf.save(safePdfFilename(`Certificate_${cert.studentName}_${cert.certificateCode}`));
}

const CONTRIB_CATEGORY_LABELS: Record<ContributionCategory, string> = {
  monthly_dues: 'ወርሃዊ የአባልነት መዋጮ',
  charity_offering: 'የበጎ አድራጎት / ድጋፍ አስተዋጽኦ',
  feast_contribution: 'የበዓል እና ጉባኤ መዋጮ',
  building_support: 'የልማት እና ህንጻ አስተዋጽኦ',
  other: 'ሌላ መንፈሳዊ አስተዋጽኦ',
};

const PAYMENT_METHOD_LABELS: Record<ContributionPaymentMethod, string> = {
  cash: 'በጥሬ ገንዘብ (Cash)',
  telebirr: 'በቴሌብር (Telebirr)',
  bank_transfer: 'በባንክ ዝውውር (Bank Transfer)',
  other: 'ሌላ መንገድ',
};

export async function downloadContributionReceiptPdf(contrib: MemberContribution): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH_PX;
  canvas.height = PAGE_HEIGHT_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('የደረሰኝ ገጽ ማዘጋጀት አልተቻለም።');

  drawPageChrome(ctx, `ኦፊሴላዊ የክፍያ ደረሰኝ · ${contrib.receiptNumber}`, 0);
  ctx.textBaseline = 'top';

  let y = 112;
  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 20px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('❖ በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ ❖', MARGIN_X, y);
  y += 38;

  ctx.fillStyle = '#183A66';
  ctx.font = `700 28px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት', MARGIN_X, y);
  y += 42;

  ctx.fillStyle = '#5C4E3D';
  ctx.font = `600 19px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('የንብረትና ሂሳብ ክፍል · ኦፊሴላዊ የገንዘብ መቀበያ ደረሰኝ (OFFICIAL RECEIPT)', MARGIN_X, y);
  y += 42;

  // Receipt Banner Strip
  ctx.fillStyle = '#183A66';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, 76);
  ctx.fillStyle = '#FFFDF7';
  ctx.font = `700 24px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(`የደረሰኝ ቁጥር፡ ${contrib.receiptNumber}`, MARGIN_X + 26, y + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#F3D078';
  ctx.fillText(`ቀን፡ ${contrib.paidDate}`, PAGE_WIDTH_PX - MARGIN_X - 26, y + 24);
  ctx.textAlign = 'left';
  y += 108;

  // Key-Value Rows Box
  const rows: Array<[string, string]> = [
    ['የከፋይ (አባል) ሙሉ ስም', contrib.studentName],
    ['የክርስትና ስም', contrib.baptismalName || '—'],
    ['የትምህርት ክፍል', CLASS_LEVEL_LABELS[contrib.classLevel] || contrib.classLevel],
    ['የመዋጮው ዓይነት', CONTRIB_CATEGORY_LABELS[contrib.category] || contrib.category],
    ['የወሩ / የምክንያቱ መግለጫ', contrib.monthLabel],
    ['የክፍያ መንገድ', PAYMENT_METHOD_LABELS[contrib.paymentMethod] || contrib.paymentMethod],
    ['የተከፈለው የገንዘብ መጠን', `${contrib.amountEtb.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ብር (ETB)`],
    ['ተቀባይ (ገንዘብ ያዥ)', contrib.recordedByName],
    ['ተጨማሪ ማስታወሻ', contrib.notes || 'የለም'],
  ];

  const rowH = 68;
  const boxH = rows.length * rowH;
  ctx.fillStyle = '#FBF4E2';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, boxH);
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 2;
  ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, boxH);

  rows.forEach(([label, val], idx) => {
    const ry = y + idx * rowH;
    if (idx > 0) {
      ctx.strokeStyle = '#DFCFAF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, ry);
      ctx.lineTo(MARGIN_X + CONTENT_WIDTH, ry);
      ctx.stroke();
    }
    ctx.fillStyle = '#6E5D48';
    ctx.font = `600 19px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(label, MARGIN_X + 24, ry + 22);

    ctx.fillStyle = idx === 6 ? '#8B1E1E' : '#1F1915';
    ctx.font = `${idx === 6 ? '700 23px' : '600 20px'} ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(val, MARGIN_X + 380, ry + 21);
  });

  y += boxH + 72;

  ctx.fillStyle = '#4A3E31';
  ctx.font = `500 19px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(
    'ይህ ዲጂታል ደረሰኝ በደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት የንብረትና ሂሳብ መዝገብ ውስጥ በትክክል መመዝገቡን ያረጋግጣል።',
    MARGIN_X,
    y
  );

  y += 120;
  ctx.strokeStyle = '#7A6A56';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(MARGIN_X + 360, y);
  ctx.stroke();
  ctx.fillStyle = '#183A66';
  ctx.font = `700 20px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(`የተቀባይ ፊርማ / ${contrib.recordedByName}`, MARGIN_X, y + 14);

  stampFooter(ctx, 1, 1);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  pdf.save(safePdfFilename(`Receipt_${contrib.receiptNumber}_${contrib.studentName}`));
}

const SLIP_STATUS_LABELS: Record<StudentAccount['status'], { label: string; color: string; bg: string }> = {
  approved: { label: '✓ የጸደቀ አባል (APPROVED)', color: '#065F46', bg: '#ECFDF5' },
  reviewed: { label: '◎ በግምገማ ላይ (UNDER REVIEW)', color: '#0B53A6', bg: '#EFF6FF' },
  rejected: { label: '✕ ውድቅ የተደረገ (REJECTED)', color: '#8B1E1E', bg: '#FDF2F2' },
  pending: { label: '◷ ማጽደቂያ በመጠበቅ ላይ (PENDING)', color: '#9A3412', bg: '#FFF7ED' },
  archived: { label: '❖ በማህደር (ተመርቋል / ARCHIVED)', color: '#143A6B', bg: '#EFF6FF' },
};

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function downloadRegistrationSlipPdf(student: StudentAccount): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH_PX;
  canvas.height = PAGE_HEIGHT_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('የምዝገባ ደረሰኝ ገጽ ማዘጋጀት አልተቻለም።');

  const refCode = `DTKM-${student.phoneKey.slice(-8)}`;
  const clsLabel = CLASS_LEVEL_LABELS[normalizeClassLevel(student.ageGroup)] || student.ageGroup;
  const statusInfo = SLIP_STATUS_LABELS[student.status] || SLIP_STATUS_LABELS.pending;

  // Parchment Chrome
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(0, 0, PAGE_WIDTH_PX, PAGE_HEIGHT_PX);
  ctx.strokeStyle = '#183A66';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, PAGE_WIDTH_PX - 84, PAGE_HEIGHT_PX - 84);
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 52, PAGE_WIDTH_PX - 104, PAGE_HEIGHT_PX - 104);
  ctx.strokeStyle = 'rgba(139, 30, 30, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(60, 60, PAGE_WIDTH_PX - 120, PAGE_HEIGHT_PX - 120);

  ctx.textBaseline = 'top';
  let y = 100;

  // Header
  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 20px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('❖ በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ ❖', MARGIN_X, y);
  y += 38;

  ctx.fillStyle = '#183A66';
  ctx.font = `700 30px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት', MARGIN_X, y);
  y += 42;

  ctx.fillStyle = '#5C4E3D';
  ctx.font = `600 19px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('ኦፊሴላዊ የተማሪ ምዝገባ ማረጋገጫ ደረሰኝ (OFFICIAL REGISTRATION SLIP)', MARGIN_X, y);
  y += 44;

  // Reference & Status Banner
  ctx.fillStyle = '#183A66';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, 76);
  ctx.fillStyle = '#FFFDF7';
  ctx.font = `700 24px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(`የምዝገባ መለያ፡ ${refCode}`, MARGIN_X + 24, y + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#F3D078';
  ctx.font = `700 20px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(statusInfo.label, PAGE_WIDTH_PX - MARGIN_X - 24, y + 26);
  ctx.textAlign = 'left';
  y += 104;

  // Top Visual Card: 3x4 Photo + Student Identity Summary + QR Code
  const cardH = 230;
  ctx.fillStyle = '#FBF4E2';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, cardH);
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 2;
  ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, cardH);

  // Left: 3x4 Photo Box
  const photoX = MARGIN_X + 22;
  const photoY = y + 22;
  const photoW = 140;
  const photoH = 186;
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(photoX, photoY, photoW, photoH);
  ctx.strokeStyle = '#8B1E1E';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(photoX, photoY, photoW, photoH);

  if (student.profile?.photoDataUrl) {
    const img = await loadHtmlImage(student.profile.photoDataUrl);
    if (img) {
      ctx.drawImage(img, photoX + 2, photoY + 2, photoW - 4, photoH - 4);
    }
  } else {
    ctx.fillStyle = '#6B5A45';
    ctx.font = `600 17px ${ETHIOPIC_FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText('ጉርድ ፎቶ', photoX + photoW / 2, photoY + 74);
    ctx.fillText('(3×4)', photoX + photoW / 2, photoY + 100);
    ctx.textAlign = 'left';
  }

  // Right: Verification QR Code
  const qrSize = 176;
  const qrX = MARGIN_X + CONTENT_WIDTH - qrSize - 22;
  const qrY = y + 27;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX, qrY, qrSize, qrSize);
  ctx.strokeStyle = '#183A66';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(qrX, qrY, qrSize, qrSize);

  try {
    const qrPayload = [
      'DTKM-SS-REG',
      `UID:${student.id}`,
      `REF:${refCode}`,
      `NAME:${student.fullName}`,
      `PHONE:${student.phone}`,
      `CLASS:${clsLabel}`,
      `STATUS:${student.status.toUpperCase()}`,
    ].join('\n');
    const qr = QRCode.create(qrPayload, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const pad = 10;
    const cellSize = (qrSize - pad * 2) / count;
    ctx.fillStyle = '#111827';
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.modules.data[r * count + c]) {
          ctx.fillRect(
            qrX + pad + c * cellSize,
            qrY + pad + r * cellSize,
            Math.ceil(cellSize),
            Math.ceil(cellSize)
          );
        }
      }
    }
  } catch {
    // skip QR cells on error
  }

  // Center: Primary Summary
  const infoX = photoX + photoW + 28;
  const infoMaxW = qrX - infoX - 24;
  let iy = y + 26;
  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('❖ የተማሪው መለያ መረጃ', infoX, iy);
  iy += 32;

  ctx.fillStyle = '#183A66';
  ctx.font = `700 28px ${ETHIOPIC_FONT_STACK}`;
  const nameLines = wrapTextLines(ctx, student.fullName, infoMaxW);
  for (const nLine of nameLines.slice(0, 2)) {
    ctx.fillText(nLine, infoX, iy);
    iy += 36;
  }

  ctx.fillStyle = '#3D3329';
  ctx.font = `600 19px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(`የክርስትና ስም፡ ${student.baptismalName || '—'}`, infoX, iy + 4);
  iy += 34;
  ctx.fillText(`ስልክ ቁጥር፡ ${student.phone}`, infoX, iy + 4);
  iy += 34;
  ctx.fillStyle = statusInfo.color;
  ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(`የትምህርት ክፍል፡ ${clsLabel}`, infoX, iy + 4);

  y += cardH + 34;

  // Detailed Registration Ledger Rows
  const p = student.profile;
  const addressParts = [p?.subCity, p?.woreda ? `ወረዳ ${p.woreda}` : '', p?.neighborhood]
    .filter(Boolean)
    .join(' · ');
  const emergencyText = p?.emergencyName
    ? `${p.emergencyName}${p.emergencyRelation ? ` (${p.emergencyRelation})` : ''}${
        p.emergencyPhone ? ` · ${p.emergencyPhone}` : ''
      }`
    : '—';
  const rows: Array<[string, string]> = [
    ['የሲስተም መለያ (Student UID)', student.id],
    [
      'ጾታ እና ዕድሜ',
      `${student.gender === 'male' ? 'ወንድ' : student.gender === 'female' ? 'ሴት' : '—'}${
        typeof student.age === 'number' ? ` · ${student.age} ዓመት` : ''
      }`,
    ],
    ['የትምህርት ክፍል', clsLabel],
    ['ኢሜይል አድራሻ', p?.email || '—'],
    ['የመኖሪያ አድራሻ', addressParts || '—'],
    [
      'የንስሐ አባት',
      p?.confessorName
        ? `${p.confessorName}${p.confessorPhone ? ` (${p.confessorPhone})` : ''}`
        : '—',
    ],
    ['የአደጋ ጊዜ ተጠሪ', emergencyText],
    ['ቃለ መሐላ እና ፊርማ', p?.oathSignature ? `✓ ${p.oathSignature}` : '—'],
  ];

  const rowH = 62;
  const ledgerH = rows.length * rowH;
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, ledgerH);
  ctx.strokeStyle = '#DFCFAF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, ledgerH);

  rows.forEach(([label, val], idx) => {
    const ry = y + idx * rowH;
    if (idx > 0) {
      ctx.strokeStyle = '#DFCFAF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, ry);
      ctx.lineTo(MARGIN_X + CONTENT_WIDTH, ry);
      ctx.stroke();
    }
    ctx.fillStyle = '#6E5D48';
    ctx.font = `600 18px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(label, MARGIN_X + 20, ry + 20);

    ctx.fillStyle = '#1F1915';
    ctx.font = `600 19px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(String(val).slice(0, 56), MARGIN_X + 350, ry + 19);
  });

  y += ledgerH + 28;

  if (student.status === 'rejected' && student.rejectionReason) {
    ctx.fillStyle = '#FDF2F2';
    ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, 92);
    ctx.strokeStyle = '#8B1E1E';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, 92);
    ctx.fillStyle = '#8B1E1E';
    ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText('❖ የአስተዳዳሪ ማሻሻያ / ውድቅ የተደረገበት ምክንያት፡', MARGIN_X + 20, y + 16);
    ctx.fillStyle = '#1F1915';
    ctx.font = `500 18px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(student.rejectionReason.slice(0, 88), MARGIN_X + 20, y + 48);
    y += 110;
  } else {
    ctx.fillStyle = '#FBF4E2';
    ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, 88);
    ctx.strokeStyle = '#DFCFAF';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, 88);
    ctx.fillStyle = '#3D3329';
    ctx.font = `500 18px ${ETHIOPIC_FONT_STACK}`;
    const noteText =
      student.status === 'approved'
        ? 'ይህ የምዝገባ ደረሰኝ ተማሪው በሰንበት ትምህርት ቤቱ በይፋ ጸድቆ መመዝገቡን ያረጋግጣል።'
        : 'ይህ የምዝገባ ደረሰኝ ቅጽዎ በትክክል መድረሱን ያረጋግጣል። አስተዳዳሪው እንዳጸደቀው በስልክ ቁጥርዎ መግባት ይችላሉ።';
    const noteLines = wrapTextLines(ctx, noteText, CONTENT_WIDTH - 40);
    let ny = y + 18;
    for (const nl of noteLines.slice(0, 2)) {
      ctx.fillText(nl, MARGIN_X + 20, ny);
      ny += 28;
    }
    y += 108;
  }

  // Verification Signature Line
  const sigY = Math.max(y + 40, PAGE_HEIGHT_PX - 210);
  ctx.strokeStyle = '#7A6A56';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, sigY);
  ctx.lineTo(MARGIN_X + 340, sigY);
  ctx.moveTo(PAGE_WIDTH_PX - MARGIN_X - 340, sigY);
  ctx.lineTo(PAGE_WIDTH_PX - MARGIN_X, sigY);
  ctx.stroke();

  ctx.fillStyle = '#183A66';
  ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('የጽሕፈት ቤት / የሰው ኃይል ክፍል ማኅተም', MARGIN_X, sigY + 14);
  ctx.textAlign = 'right';
  ctx.fillText(`የወጣበት ቀን፡ ${new Date().toISOString().slice(0, 10)}`, PAGE_WIDTH_PX - MARGIN_X, sigY + 14);
  ctx.textAlign = 'left';

  stampFooter(ctx, 1, 1);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  pdf.save(safePdfFilename(`Registration_Slip_${refCode}_${student.fullName}`));
}

export interface ReportCardPdfInput {
  studentUid: string;
  studentName: string;
  baptismalName?: string;
  phone?: string;
  classLevel: string;
  studyMode?: StudentStudyMode;
  academicYear: string;
  result?: StudentAnnualResult | null;
  attendanceRecords?: AttendanceRecord[];
}

export async function downloadStudentReportCardPdf(input: ReportCardPdfInput): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH_PX;
  canvas.height = PAGE_HEIGHT_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('የተማሪ ውጤት ካርድ ማዘጋጀት አልተቻለም።');

  const normClass = normalizeClassLevel(input.classLevel as AgeGroup);
  const classLabel = CLASS_LEVEL_LABELS[normClass] || input.classLevel;
  const studyModeLabel =
    input.studyMode === 'distance'
      ? 'የርቀት ተማሪ (በ15 ቀን እሑድ)'
      : 'መደበኛ ተማሪ (ቅዳሜና እሑድ)';

  drawPageChrome(ctx, `የተማሪ የውጤት እና የተገኝነት ካርድ · ${input.academicYear}`, 0);
  ctx.textBaseline = 'top';

  let y = 96;
  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 19px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('❖ በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ ❖', MARGIN_X, y);
  y += 34;

  ctx.fillStyle = '#183A66';
  ctx.font = `700 28px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት', MARGIN_X, y);
  y += 38;

  ctx.fillStyle = '#5C4E3D';
  ctx.font = `600 18px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(
    'የትምህርትና ሥልጠና ክፍል · የተማሪ ዓመታዊ የውጤት እና የተገኝነት ሪፖርት ካርድ',
    MARGIN_X,
    y
  );
  y += 38;

  // Banner Strip
  ctx.fillStyle = '#183A66';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, 74);
  ctx.fillStyle = '#FFFDF7';
  ctx.font = `700 22px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(`የትምህርት ዘመን፡ ${input.academicYear}`, MARGIN_X + 24, y + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#F3D078';
  ctx.font = `700 20px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(classLabel, PAGE_WIDTH_PX - MARGIN_X - 24, y + 25);
  ctx.textAlign = 'left';
  y += 94;

  // Student Profile Box
  const profileBoxH = 148;
  ctx.fillStyle = '#FBF4E2';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, profileBoxH);
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, profileBoxH);

  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 17px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('❖ የተማሪው ዝርዝር መለያ መረጃ', MARGIN_X + 22, y + 16);

  ctx.fillStyle = '#183A66';
  ctx.font = `700 25px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(input.studentName, MARGIN_X + 22, y + 48);

  ctx.fillStyle = '#3D3329';
  ctx.font = `600 18px ${ETHIOPIC_FONT_STACK}`;
  const leftMeta = `የክርስትና ስም፡ ${input.baptismalName || '—'}   ·   መለያ፡ ${input.studentUid}`;
  ctx.fillText(leftMeta, MARGIN_X + 22, y + 86);
  ctx.fillText(
    `የትምህርት መርሐ ግብር፡ ${studyModeLabel}${input.phone ? `   ·   ስልክ፡ ${input.phone}` : ''}`,
    MARGIN_X + 22,
    y + 114
  );
  y += profileBoxH + 24;

  // Attendance Stats Calculation
  const attList = input.attendanceRecords || [];
  let presentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;
  let absentCount = 0;
  for (const r of attList) {
    if (r.status === 'present') presentCount += 1;
    else if (r.status === 'late') lateCount += 1;
    else if (r.status === 'excused') excusedCount += 1;
    else if (r.status === 'absent') absentCount += 1;
  }
  const totalSessions = attList.length;
  const attendancePct =
    totalSessions > 0 ? Math.round(((presentCount + lateCount) / totalSessions) * 100) : 100;

  // Subject Grades Table
  const configuredSubjects = getSubjectsForClass(normClass);
  const scores = input.result?.scores || {};
  const subjects =
    configuredSubjects.length > 0
      ? configuredSubjects
      : Object.keys(scores).map((key, idx) => ({
          key,
          code: String(idx + 1).padStart(2, '0'),
          labelAm: getSubjectLabel(key),
          shortLabelAm: getSubjectShortLabel(key),
          descriptionAm: '',
          maxScore: 100 as const,
        }));
  const totalScore = input.result?.totalScore ?? 0;
  const avg = input.result?.averageOutOf100 ?? 0;
  const statusLabel =
    !input.result
      ? 'ውጤት ገና አልተመዘገበም'
      : avg >= 85
      ? 'በልዩ ብቃት አልፏል (Excellent)'
      : avg >= 70
      ? 'በጥሩ ውጤት አልፏል (Very Good)'
      : avg >= 50
      ? 'አልፏል (Pass)'
      : 'ተጨማሪ ክትትል ያስፈልጋል';

  // KPI Strip (4 boxes)
  const kpiW = (CONTENT_WIDTH - 36) / 4;
  const kpis: Array<[string, string, string]> = [
    ['ጠቅላላ ውጤት', input.result ? `${totalScore} / ${subjects.length * 100}` : '—', '#183A66'],
    ['አማካይ ውጤት', input.result ? `${avg}%` : '—', avg >= 50 ? '#065F46' : '#8B1E1E'],
    ['የውጤት ደረጃ', input.result ? (avg >= 85 ? 'ልዩ ብቃት' : avg >= 70 ? 'በጣም ጥሩ' : avg >= 50 ? 'አልፏል' : 'ክትትል') : '—', '#8B1E1E'],
    ['የተገኝነት መጠን', totalSessions > 0 ? `${attendancePct}% (${totalSessions} ቀናት)` : 'መረጃ የለም', '#183A66'],
  ];

  kpis.forEach(([kLabel, kVal, kColor], idx) => {
    const kx = MARGIN_X + idx * (kpiW + 12);
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(kx, y, kpiW, 88);
    ctx.strokeStyle = '#DFCFAF';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(kx, y, kpiW, 88);

    ctx.fillStyle = '#6E5D48';
    ctx.font = `600 15px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(kLabel, kx + 14, y + 16);

    ctx.fillStyle = kColor;
    ctx.font = `700 22px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(kVal, kx + 14, y + 46);
  });
  y += 110;

  // Section Title: Subject Marks
  ctx.fillStyle = '#183A66';
  ctx.font = `700 21px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('❖ የየትምህርቱ ዝርዝር ውጤት (ከ 100)', MARGIN_X, y);
  y += 34;

  const rowH = 54;
  const tableHeaderH = 44;
  const tableH = tableHeaderH + subjects.length * rowH;

  ctx.fillStyle = '#183A66';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, tableHeaderH);
  ctx.fillStyle = '#FFFDF7';
  ctx.font = `700 17px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('ተ.ቁ', MARGIN_X + 18, y + 13);
  ctx.fillText('የትምህርት ዓይነት', MARGIN_X + 90, y + 13);
  ctx.fillText('አፈጻጸም', MARGIN_X + 610, y + 13);
  ctx.textAlign = 'right';
  ctx.fillText('ውጤት (/100)', MARGIN_X + CONTENT_WIDTH - 22, y + 13);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(MARGIN_X, y + tableHeaderH, CONTENT_WIDTH, subjects.length * rowH);
  ctx.strokeStyle = '#DFCFAF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, tableH);

  subjects.forEach((subj, idx) => {
    const ry = y + tableHeaderH + idx * rowH;
    if (idx > 0) {
      ctx.strokeStyle = '#EDE2CB';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, ry);
      ctx.lineTo(MARGIN_X + CONTENT_WIDTH, ry);
      ctx.stroke();
    }
    const rawVal = scores[subj.key];
    const hasScore = typeof rawVal === 'number';
    const score = hasScore ? rawVal : 0;

    ctx.fillStyle = '#6E5D48';
    ctx.font = `600 17px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(`${idx + 1}.`, MARGIN_X + 22, ry + 17);

    ctx.fillStyle = '#1F1915';
    ctx.font = `600 18px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(subj.labelAm, MARGIN_X + 90, ry + 16);

    // Progress Bar
    const barX = MARGIN_X + 610;
    const barY = ry + 20;
    const barW = 240;
    const barH = 12;
    ctx.fillStyle = '#F3EAD8';
    ctx.fillRect(barX, barY, barW, barH);
    if (hasScore) {
      ctx.fillStyle = score >= 75 ? '#065F46' : score >= 50 ? '#183A66' : '#8B1E1E';
      ctx.fillRect(barX, barY, Math.max(4, (Math.min(100, Math.max(0, score)) / 100) * barW), barH);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = hasScore ? (score >= 50 ? '#183A66' : '#8B1E1E') : '#9A8B7A';
    ctx.font = `700 19px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(hasScore ? `${score} / 100` : '—', MARGIN_X + CONTENT_WIDTH - 22, ry + 16);
    ctx.textAlign = 'left';
  });

  y += tableH + 28;

  // Attendance Summary Box
  ctx.fillStyle = '#183A66';
  ctx.font = `700 20px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('❖ የተገኝነት (Attendance) ማጠቃለያ', MARGIN_X, y);
  y += 32;

  ctx.fillStyle = '#FBF4E2';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, 86);
  ctx.strokeStyle = '#DFCFAF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, 86);

  const attCols: Array<[string, number, string]> = [
    ['የተገኘ (Present)', presentCount, '#065F46'],
    ['ዘግይቶ የመጣ (Late)', lateCount, '#9A3412'],
    ['በፍቃድ የቀረ (Excused)', excusedCount, '#183A66'],
    ['ያለ ፍቃድ የቀረ (Absent)', absentCount, '#8B1E1E'],
  ];
  const attW = CONTENT_WIDTH / 4;
  attCols.forEach(([aLabel, aCount, aColor], idx) => {
    const ax = MARGIN_X + idx * attW + 20;
    ctx.fillStyle = '#6E5D48';
    ctx.font = `600 15px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(aLabel, ax, y + 16);
    ctx.fillStyle = aColor;
    ctx.font = `700 24px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(`${aCount} ቀን`, ax, y + 44);
  });
  y += 108;

  // Standing & Teacher Remarks
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, 118);
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, 118);

  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText(`❖ አጠቃላይ ውሳኔ፡ ${statusLabel}`, MARGIN_X + 20, y + 16);

  ctx.fillStyle = '#2C241E';
  ctx.font = `500 18px ${ETHIOPIC_FONT_STACK}`;
  const remarkText = input.result?.remarks?.trim()
    ? `የመምህር አስተያየት፡ ${input.result.remarks.trim()}`
    : 'የመምህር አስተያየት፡ ተማሪው በመንፈሳዊ ትምህርትና በሥነ-ምግባር ተሳትፎው እንዲበረታ ይመከራል።';
  const remarkLines = wrapTextLines(ctx, remarkText, CONTENT_WIDTH - 40);
  let ry = y + 50;
  for (const rLine of remarkLines.slice(0, 2)) {
    ctx.fillText(rLine, MARGIN_X + 20, ry);
    ry += 28;
  }

  // Signatures Row
  const sigY = PAGE_HEIGHT_PX - 185;
  ctx.strokeStyle = '#7A6A56';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, sigY);
  ctx.lineTo(MARGIN_X + 340, sigY);
  ctx.moveTo(PAGE_WIDTH_PX - MARGIN_X - 340, sigY);
  ctx.lineTo(PAGE_WIDTH_PX - MARGIN_X, sigY);
  ctx.stroke();

  ctx.fillStyle = '#183A66';
  ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('የትምህርት ክፍል ኃላፊ ፊርማ', MARGIN_X, sigY + 14);
  ctx.textAlign = 'right';
  ctx.fillText(`የወጣበት ቀን፡ ${new Date().toISOString().slice(0, 10)}`, PAGE_WIDTH_PX - MARGIN_X, sigY + 14);
  ctx.textAlign = 'left';

  // Official Gold Seal
  const sealCx = PAGE_WIDTH_PX / 2;
  ctx.textAlign = 'center';
  ctx.beginPath();
  ctx.arc(sealCx, sigY - 8, 38, 0, Math.PI * 2);
  ctx.fillStyle = '#FBF4E2';
  ctx.fill();
  ctx.strokeStyle = '#C9973E';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#8B1E1E';
  ctx.font = `700 13px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('ቅዱስ ሚካኤል', sealCx, sigY - 22);
  ctx.fillStyle = '#183A66';
  ctx.font = `600 12px ${ETHIOPIC_FONT_STACK}`;
  ctx.fillText('ሰንበት ት/ቤት', sealCx, sigY - 2);
  ctx.textAlign = 'left';

  stampFooter(ctx, 1, 1);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  pdf.save(safePdfFilename(`Report_Card_${input.studentName}_${input.academicYear}`));
}

export interface ClassMarksheetPdfInput {
  classLevel: ClassLevelKey;
  academicYear: string;
  studyModeLabel: string;
  entries: ClassRankEntry[];
  preparedBy?: string;
}

export async function downloadClassMarksheetPdf(input: ClassMarksheetPdfInput): Promise<void> {
  if (input.entries.length === 0) {
    throw new Error('ለPDF ማውጣት ቢያንስ የአንድ ተማሪ ውጤት መኖር አለበት።');
  }
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed with available font stack
    }
  }

  const LAND_W = 1754;
  const LAND_H = 1240;
  const PAD_X = 76;
  const TABLE_W = LAND_W - PAD_X * 2;

  const classLabel = CLASS_LEVEL_LABELS[input.classLevel] || input.classLevel;
  const subjects = getSubjectsForClass(input.classLevel);
  const classAvg =
    Math.round(
      (input.entries.reduce((acc, e) => acc + e.averageOutOf100, 0) / input.entries.length) * 10
    ) / 10;
  const passCount = input.entries.filter((e) => e.averageOutOf100 >= 50).length;

  const pages: HTMLCanvasElement[] = [];

  const drawSheetChrome = (ctx: CanvasRenderingContext2D, pageIndex: number) => {
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(0, 0, LAND_W, LAND_H);
    ctx.strokeStyle = '#183A66';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, LAND_W - 72, LAND_H - 72);
    ctx.strokeStyle = 'rgba(139, 30, 30, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(46, 46, LAND_W - 92, LAND_H - 92);

    ctx.textBaseline = 'top';
    if (pageIndex === 0) {
      ctx.fillStyle = '#8B1E1E';
      ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
      ctx.fillText('❖ በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ ❖', PAD_X, 72);

      ctx.fillStyle = '#183A66';
      ctx.font = `700 28px ${ETHIOPIC_FONT_STACK}`;
      ctx.fillText(
        `የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት — ${classLabel} ሙሉ የውጤት እና የደረጃ ሰንጠረዥ`,
        PAD_X,
        104
      );

      ctx.fillStyle = '#4A3E31';
      ctx.font = `600 18px ${ETHIOPIC_FONT_STACK}`;
      ctx.fillText(
        `የትምህርት ዘመን፡ ${input.academicYear}   ·   መርሐ ግብር፡ ${input.studyModeLabel}   ·   ተማሪዎች፡ ${input.entries.length}   ·   የክፍል አማካይ፡ ${classAvg}%   ·   ያለፉ፡ ${passCount}/${input.entries.length}`,
        PAD_X,
        146
      );
    } else {
      ctx.fillStyle = '#8B1E1E';
      ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
      ctx.fillText(
        `❖ ${classLabel} · ${input.academicYear} ሙሉ የውጤት እና የደረጃ ሰንጠረዥ (ቀጣይ ገጽ) ❖`,
        PAD_X,
        72
      );
    }
  };

  // Column geometry
  const rankW = 68;
  const nameW = 290;
  const totalW = 104;
  const avgW = 104;
  const statusW = 152;
  const subjAreaW = TABLE_W - (rankW + nameW + totalW + avgW + statusW);
  const subjColW = subjAreaW / Math.max(1, subjects.length);

  const drawTableHeader = (ctx: CanvasRenderingContext2D, y: number) => {
    const hdrH = 54;
    ctx.fillStyle = '#183A66';
    ctx.fillRect(PAD_X, y, TABLE_W, hdrH);
    ctx.fillStyle = '#FFFDF7';
    ctx.font = `700 16px ${ETHIOPIC_FONT_STACK}`;
    ctx.textBaseline = 'middle';

    let x = PAD_X;
    ctx.fillText('ደረጃ', x + 12, y + hdrH / 2);
    x += rankW;
    ctx.fillText('የተማሪው ሙሉ ስም', x + 12, y + hdrH / 2);
    x += nameW;

    subjects.forEach((subj) => {
      const shortLabel = subj.labelAm.length > 13 ? `${subj.labelAm.slice(0, 12)}…` : subj.labelAm;
      ctx.font = `600 14px ${ETHIOPIC_FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(shortLabel, x + subjColW / 2, y + hdrH / 2);
      x += subjColW;
    });

    ctx.font = `700 16px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText('ጠቅላላ', x + totalW / 2, y + hdrH / 2);
    x += totalW;
    ctx.fillText('አማካይ', x + avgW / 2, y + hdrH / 2);
    x += avgW;
    ctx.fillText('ደረጃ/ሁኔታ', x + statusW / 2, y + hdrH / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    return y + hdrH;
  };

  const ROW_H = 52;
  const FIRST_PAGE_Y = 192;
  const NEXT_PAGE_Y = 112;
  const MAX_Y = LAND_H - 132;

  const createPageContext = (): CanvasRenderingContext2D => {
    const c = document.createElement('canvas');
    c.width = LAND_W;
    c.height = LAND_H;
    const context = c.getContext('2d');
    if (!context) throw new Error('የPDF ገጽ ማዘጋጀት አልተቻለም።');
    pages.push(c);
    return context;
  };

  let pageIdx = 0;
  let ctx: CanvasRenderingContext2D = createPageContext();
  drawSheetChrome(ctx, 0);
  let y = drawTableHeader(ctx, FIRST_PAGE_Y);

  for (let i = 0; i < input.entries.length; i += 1) {
    if (y + ROW_H > MAX_Y) {
      pageIdx += 1;
      ctx = createPageContext();
      drawSheetChrome(ctx, pageIdx);
      y = drawTableHeader(ctx, NEXT_PAGE_Y);
    }

    const entry = input.entries[i];
    ctx.fillStyle = i % 2 === 0 ? '#FFFDF9' : '#FBF4E2';
    ctx.fillRect(PAD_X, y, TABLE_W, ROW_H);
    ctx.strokeStyle = '#DFCFAF';
    ctx.lineWidth = 1;
    ctx.strokeRect(PAD_X, y, TABLE_W, ROW_H);

    ctx.textBaseline = 'middle';
    const midY = y + ROW_H / 2;
    let x = PAD_X;

    // Rank
    ctx.fillStyle = entry.rank <= 3 ? '#8B1E1E' : '#183A66';
    ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(`${entry.rank}ኛ`, x + 14, midY);
    x += rankW;

    // Student name (+ baptismal name subtitle if available)
    ctx.fillStyle = '#1F1915';
    ctx.font = `700 17px ${ETHIOPIC_FONT_STACK}`;
    const displayName =
      entry.studentName.length > 26 ? `${entry.studentName.slice(0, 25)}…` : entry.studentName;
    ctx.fillText(displayName, x + 10, entry.baptismalName ? midY - 9 : midY);
    if (entry.baptismalName) {
      ctx.fillStyle = '#6E5D48';
      ctx.font = `500 13px ${ETHIOPIC_FONT_STACK}`;
      ctx.fillText(`የክርስትና፡ ${entry.baptismalName.slice(0, 22)}`, x + 10, midY + 12);
    }
    x += nameW;

    // Subjects
    subjects.forEach((subj) => {
      const val = entry.scores[subj.key];
      ctx.textAlign = 'center';
      ctx.fillStyle = typeof val === 'number' ? (val >= 50 ? '#183A66' : '#8B1E1E') : '#9A8B7A';
      ctx.font = `600 17px ${ETHIOPIC_FONT_STACK}`;
      ctx.fillText(typeof val === 'number' ? String(val) : '—', x + subjColW / 2, midY);
      x += subjColW;
    });

    // Total
    ctx.fillStyle = '#1F1915';
    ctx.font = `700 17px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(String(entry.totalScore), x + totalW / 2, midY);
    x += totalW;

    // Average
    ctx.fillStyle = entry.averageOutOf100 >= 50 ? '#065F46' : '#8B1E1E';
    ctx.font = `700 18px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(`${entry.averageOutOf100}%`, x + avgW / 2, midY);
    x += avgW;

    // Standing label
    const gradeLabel =
      entry.averageOutOf100 >= 85
        ? 'እጅግ በጣም ጥሩ'
        : entry.averageOutOf100 >= 70
        ? 'በጣም ጥሩ'
        : entry.averageOutOf100 >= 50
        ? 'አልፏል'
        : 'ተጨማሪ ክትትል';
    ctx.fillStyle = entry.averageOutOf100 >= 50 ? '#065F46' : '#8B1E1E';
    ctx.font = `700 15px ${ETHIOPIC_FONT_STACK}`;
    ctx.fillText(gradeLabel, x + statusW / 2, midY);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    y += ROW_H;
  }

  // Stamp footer on every page
  pages.forEach((pg, idx) => {
    const pCtx = pg.getContext('2d');
    if (!pCtx) return;
    const fy = LAND_H - 92;
    pCtx.strokeStyle = '#DFCFAF';
    pCtx.lineWidth = 1.2;
    pCtx.beginPath();
    pCtx.moveTo(PAD_X, fy);
    pCtx.lineTo(LAND_W - PAD_X, fy);
    pCtx.stroke();

    pCtx.fillStyle = '#5C4E3D';
    pCtx.font = `500 16px ${ETHIOPIC_FONT_STACK}`;
    pCtx.fillText(
      `የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት · የትምህርትና ሥልጠና ክፍል${
        input.preparedBy ? ` · ያዘጋጀው፡ ${input.preparedBy}` : ''
      } · ቀን፡ ${new Date().toISOString().slice(0, 10)}`,
      PAD_X,
      fy + 18
    );

    pCtx.textAlign = 'right';
    pCtx.fillStyle = '#183A66';
    pCtx.font = `700 16px ${ETHIOPIC_FONT_STACK}`;
    pCtx.fillText(`ገጽ ${idx + 1} ከ ${pages.length}`, LAND_W - PAD_X, fy + 18);
    pCtx.textAlign = 'left';
  });

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  pages.forEach((pg, idx) => {
    if (idx > 0) pdf.addPage('a4', 'landscape');
    pdf.addImage(pg.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  });
  pdf.save(safePdfFilename(`Class_Marksheet_${classLabel}_${input.academicYear}`));
}



