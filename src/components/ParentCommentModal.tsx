import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  GraduationCap,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../data/educationCurriculum';
import {
  createParentComment,
  deleteParentComment,
  subscribeParentCommentsForStudent,
} from '../services/firestoreService';
import {
  ClassLevelKey,
  NotificationPriority,
  ParentComment,
  ParentCommentCategory,
  ParentCommentSenderRole,
} from '../types';

const CATEGORY_LABELS: Record<ParentCommentCategory, string> = {
  academic: 'የትምህርት ሁኔታ',
  behavior: 'ሥነ-ምግባር እና ተሳትፎ',
  attendance: 'ተገኝነት / መቅረት',
  spiritual: 'መንፈሳዊ ዕድገት',
  general: 'አጠቃላይ መልእክት',
};

function formatCommentTime(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    try {
      return (ts as { toDate: () => Date }).toDate().toLocaleString('am-ET', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'አሁን';
    }
  }
  return 'አሁን';
}

interface ParentCommentModalProps {
  studentUid: string;
  studentName: string;
  classLevel: ClassLevelKey;
  senderRole: ParentCommentSenderRole;
  senderUid: string;
  senderName: string;
  staffEmails?: string[];
  onClose: () => void;
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

export function ParentCommentModal({
  studentUid,
  studentName,
  classLevel,
  senderRole,
  senderUid,
  senderName,
  staffEmails = [],
  onClose,
  onNotice,
  onError,
}: ParentCommentModalProps) {
  const normalizedClass = normalizeClassLevel(classLevel);
  const [comments, setComments] = useState<ParentComment[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [category, setCategory] = useState<ParentCommentCategory>('academic');
  const [priority, setPriority] = useState<NotificationPriority>('normal');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);

  useEffect(() => {
    setLoadingList(true);
    const unsub = subscribeParentCommentsForStudent(
      studentUid,
      (items) => {
        setComments(items);
        setLoadingList(false);
      },
      () => {
        setComments([]);
        setLoadingList(false);
      }
    );
    return () => unsub();
  }, [studentUid]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setLocalError(null);
    setLocalSuccess(null);

    if (title.trim().length < 2) {
      setLocalError('እባክዎ አጭር ርዕስ ያስገቡ።');
      return;
    }
    if (message.trim().length < 3) {
      setLocalError('እባክዎ ለወላጅ የሚደርሰውን አስተያየት በዝርዝር ይጻፉ።');
      return;
    }

    setSending(true);
    try {
      await createParentComment({
        studentUid,
        studentName,
        classLevel: normalizedClass,
        senderRole,
        senderUid,
        senderName,
        category,
        priority,
        title: title.trim(),
        message: message.trim(),
        staffEmails,
      });
      setTitle('');
      setMessage('');
      setPriority('normal');
      const okMsg = `ለተማሪ ${studentName} ወላጅ / አሳዳጊ አስተያየት ተልኳል።`;
      setLocalSuccess(okMsg);
      onNotice?.(okMsg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'አስተያየቱን መላክ አልተቻለም።';
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    setDeletingId(commentId);
    setLocalError(null);
    try {
      await deleteParentComment(commentId);
      onNotice?.('አስተያየቱ ተሰርዟል።');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'አስተያየቱን መሰረዝ አልተቻለም።';
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#140C06]/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-[#FFFDF7] border border-[#C9973E] rounded-xl max-w-2xl w-full my-auto shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#143A6B] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-amber-200">
              ❖ የወላጅ / አሳዳጊ መከታተያ አስተያየት ❖
            </p>
            <h3 className="text-base sm:text-lg font-bold truncate">
              ለ{studentName} ወላጅ አስተያየት ላክ
            </h3>
            <p className="text-xs text-white/80 mt-0.5">
              {CLASS_LEVEL_LABELS[normalizedClass]} · ላኪ፡{' '}
              {senderRole === 'admin' ? 'ዋና አስተዳዳሪ' : 'መምህር'} ({senderName})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ዝጋ"
            className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto brana-scroll">
          {localError && (
            <div className="border border-[#8B1E1E]/40 bg-[#FDF2F2] text-[#8B1E1E] rounded-md px-3.5 py-2.5 text-xs font-medium">
              {localError}
            </div>
          )}

          {localSuccess && (
            <div className="border border-emerald-300 bg-emerald-50 text-emerald-900 rounded-md px-3.5 py-2.5 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{localSuccess}</span>
            </div>
          )}

          {/* Compose Form */}
          <form
            onSubmit={handleSend}
            className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4 space-y-3.5"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#143A6B]">
              <MessageSquarePlus className="w-4 h-4 text-[#8B1E1E]" />
              <span>አዲስ አስተያየት ለወላጅ</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  የአስተያየቱ ዘርፍ
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ParentCommentCategory)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                >
                  {(Object.keys(CATEGORY_LABELS) as ParentCommentCategory[]).map((k) => (
                    <option key={k} value={k}>
                      {CATEGORY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  አስቸኳይነት
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as NotificationPriority)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                >
                  <option value="normal">መደበኛ (Normal)</option>
                  <option value="urgent">አስቸኳይ (Urgent)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                ርዕስ *
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="ለምሳሌ፡ የልጅዎ የትምህርት ተሳትፎ እና ተገኝነት ሁኔታ"
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                ለወላጅ የሚደርስ መልእክት / አስተያየት *
              </label>
              <textarea
                rows={3}
                required
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="ስለ ተማሪው የትምህርት፣ የተገኝነት፣ የሥነ-ምግባር ወይም የመንፈሳዊ ዕድገት ሁኔታ ለወላጅ ግልጽ መልእክት ይጻፉ..."
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sending}
                className="px-4 py-2 text-xs font-bold bg-[#143A6B] hover:bg-[#0F2D54] text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'በመላክ ላይ...' : 'ለወላጅ ላክ'}</span>
              </button>
            </div>
          </form>

          {/* Previously Sent Comments */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between border-b border-[#DFCFAF] pb-2">
              <h4 className="text-xs font-bold text-[#143A6B]">
                ቀደም ሲል የተላኩ አስተያየቶች ({comments.length})
              </h4>
              <span className="text-[11px] text-[#5C4E3D]">
                ወላጁ ሲያነብ «አንብቦታል» ይታያል
              </span>
            </div>

            {loadingList ? (
              <p className="text-xs text-[#5C4E3D] py-4 text-center">በመጫን ላይ...</p>
            ) : comments.length === 0 ? (
              <p className="text-xs text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4 text-center">
                ለዚህ ተማሪ ወላጅ ገና ምንም አስተያየት አልተላከም።
              </p>
            ) : (
              <div className="space-y-2.5">
                {comments.map((item) => {
                  const canDelete = senderRole === 'admin' || item.senderUid === senderUid;
                  return (
                    <div
                      key={item.id}
                      className={`border rounded-lg p-3.5 space-y-1.5 ${
                        item.priority === 'urgent'
                          ? 'bg-[#FDF2F2]/70 border-[#8B1E1E]/40'
                          : 'bg-white border-[#DFCFAF]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-bold text-[#143A6B] inline-flex items-center gap-1">
                              {item.senderRole === 'admin' ? (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#8B1E1E]" />
                              ) : (
                                <GraduationCap className="w-3.5 h-3.5 text-[#143A6B]" />
                              )}
                              <span>
                                {item.senderRole === 'admin' ? 'ዋና አስተዳዳሪ' : 'መምህር'} ({item.senderName})
                              </span>
                            </span>
                            <span className="text-[#7D6C57]">·</span>
                            <span className="font-semibold text-[#52473A]">
                              {CATEGORY_LABELS[item.category]}
                            </span>
                            {item.priority === 'urgent' && (
                              <>
                                <span className="text-[#7D6C57]">·</span>
                                <span className="font-bold text-[#8B1E1E]">አስቸኳይ</span>
                              </>
                            )}
                          </div>
                          <h5 className="text-sm font-bold text-[#1F1915]">{item.title}</h5>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {item.isReadByParent ? (
                            <span className="text-[11px] font-semibold text-emerald-800 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>ወላጅ አንብቦታል</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-amber-800 inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              <span>ገና አልተነበበም</span>
                            </span>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => void handleDelete(item.id)}
                              title="ሰርዝ"
                              className="p-1 text-[#8B1E1E] hover:bg-red-50 rounded cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-[#2C241E] leading-relaxed whitespace-pre-wrap">
                        {item.message}
                      </p>

                      <p className="text-[11px] font-mono tabular-nums text-[#7D6C57]">
                        {formatCommentTime(item.createdAt)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
