import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, KeyRound, Send } from 'lucide-react';
import { submitPinResetRequest } from '../services/firestoreService';
import { formatFirestoreUserError } from '../utils/validation';

interface PinResetRequestBoxProps {
  accountRole: 'student' | 'teacher';
  defaultPhone?: string;
}

export function PinResetRequestBox({
  accountRole,
  defaultPhone = '',
}: PinResetRequestBoxProps) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(defaultPhone);
  const [requesterName, setRequesterName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await submitPinResetRequest({
        accountRole,
        phone: phone.trim(),
        requesterName: requesterName.trim(),
        note: note.trim(),
      });
      setSent(true);
      setNote('');
    } catch (err) {
      setErrorMsg(
        formatFirestoreUserError(err, 'የይለፍ ቃል ማስጀመሪያ ጥያቄ መላክ አልተቻለም።')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <div className="pt-1 text-center">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setSent(false);
            setErrorMsg(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#143A6B] hover:text-[#8B1E1E] underline-offset-4 hover:underline cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>የይለፍ ቃል (PIN) ከረሱ ለአስተዳዳሪ ጥያቄ ይላኩ</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-xl p-4 space-y-3 text-left">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#143A6B]">
          <KeyRound className="w-4 h-4 text-[#8B1E1E]" />
          <h4 className="text-xs font-bold">
            የይለፍ ቃል (PIN) ዳግም ማስጀመሪያ ጥያቄ
          </h4>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-[11px] font-semibold text-[#5C4E3D] hover:text-[#1F1915] cursor-pointer"
        >
          ዝጋ
        </button>
      </div>

      {sent ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-900 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">ጥያቄዎ ለዋና አስተዳዳሪ በተሳካ ሁኔታ ተልኳል!</p>
            <p className="mt-0.5 text-[11px]">
              አስተዳዳሪው አዲስ ጊዜያዊ PIN እንዳዘጋጀልዎ በስልክ ቁጥርዎ መግባት ይችላሉ።
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <p className="text-[11px] text-[#5C4E3D]">
            የተመዘገቡበትን ስልክ ቁጥርና ስምዎን ያስገቡ። ዋና አስተዳዳሪው አዲስ PIN ያዘጋጅልዎታል።
          </p>

          {errorMsg && (
            <div className="p-2.5 text-[11px] bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded-lg">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="የተመዘገቡበት ስልክ (09...)"
              className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg font-mono"
            />
            <input
              type="text"
              required
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="ሙሉ ስምዎ"
              className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg"
            />
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="ማብራሪያ (አማራጭ)..."
            className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-3.5 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'በመላክ ላይ...' : 'ጥያቄውን ላክ'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
