import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, Mail, Phone, Trash2 } from 'lucide-react';
import {
  deleteContactMessage,
  updateContactMessageStatus,
} from '../../services/firestoreService';
import { ContactMessage, ContactMessageStatus } from '../../types';

interface AdminContactInboxSectionProps {
  user: User;
  messages: ContactMessage[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const STATUS_LABELS: Record<ContactMessageStatus, string> = {
  new: 'አዲስ',
  read: 'የታየ',
  resolved: 'ምላሽ የተሰጠው',
};

export function AdminContactInboxSection({
  user,
  messages,
  onNotice,
  onError,
}: AdminContactInboxSectionProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | ContactMessageStatus>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filterStatus === 'all') return messages;
    return messages.filter((m) => m.status === filterStatus);
  }, [messages, filterStatus]);

  const handleStatusUpdate = async (
    msg: ContactMessage,
    nextStatus: ContactMessageStatus,
    noteText?: string
  ) => {
    setBusyId(msg.id);
    try {
      await updateContactMessageStatus(msg.id, {
        status: nextStatus,
        adminNote: noteText !== undefined ? noteText : msg.adminNote || '',
        resolvedByUid: user.uid,
      });
      setEditingId(null);
      onNotice('የመልእክቱ ሁኔታ በተሳካ ሁኔታ ተዘምኗል።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ሁኔታውን ማዘመን አልተቻለም።');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteContactMessage(id);
      setConfirmDeleteId(null);
      onNotice('መልእክቱ ተሰርዟል።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መልእክቱን ማጥፋት አልተቻለም።');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
        <div>
          <h3 className="text-base font-bold text-[#143A6B]">
            ❖ ከጎብኚዎች የደረሱ የ«ያግኙን» መልእክቶች (Inbox)
          </h3>
          <p className="text-xs text-[#52473A] mt-0.5 tabular-nums">
            ጠቅላላ {messages.length} መልእክቶች · {messages.filter((m) => m.status === 'new').length} አዲስ
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-lg">
          {(['all', 'new', 'read', 'resolved'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                filterStatus === st
                  ? 'bg-[#143A6B] text-white'
                  : 'text-[#52473A] hover:text-[#1A1612]'
              }`}
            >
              {st === 'all' ? 'ሁሉም' : STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#52473A]">
          በዚህ ማጣሪያ የገባ የጎብኚ መልእክት የለም።
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <div
                key={item.id}
                className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#143A6B]">{item.subject}</span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                          item.status === 'new'
                            ? 'bg-[#FDF2F2] border-[#8B1E1E]/35 text-[#8B1E1E]'
                            : item.status === 'read'
                            ? 'bg-[#FBF4E2] border-[#C9973E]/50 text-[#7A5412]'
                            : 'bg-emerald-50 border-emerald-700/30 text-emerald-800'
                        }`}
                      >
                        {STATUS_LABELS[item.status]}
                      </span>
                    </div>
                    <p className="text-xs text-[#52473A] mt-1 flex flex-wrap items-center gap-3">
                      <span className="font-semibold text-[#1A1612]">{item.fullName}</span>
                      {item.phone && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone className="w-3 h-3" />
                          {item.phone}
                        </span>
                      )}
                      {item.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {item.email}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.status === 'new' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleStatusUpdate(item, 'read')}
                        className="px-2.5 py-1 text-xs font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] cursor-pointer"
                      >
                        ታይቷል በል
                      </button>
                    )}
                    {item.status !== 'resolved' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => {
                          setEditingId(item.id);
                          setNoteDraft(item.adminNote || '');
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-[#143A6B] text-white rounded hover:bg-[#0F2D54] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>ምላሽ / ዝጋ</span>
                      </button>
                    )}
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleDelete(item.id)}
                          className="px-2 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                        >
                          አጥፋ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs bg-[#FAF7F0] border border-[#DFCFAF] rounded cursor-pointer"
                        >
                          ተው
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="መልእክቱን አጥፋ"
                        className="p-1.5 text-xs border border-[#8B1E1E]/30 rounded text-[#8B1E1E] hover:bg-[#FDF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[#1F1915] bg-[#FAF7F0] border border-[#DFCFAF]/70 rounded p-3 whitespace-pre-wrap leading-relaxed">
                  {item.message}
                </p>

                {item.adminNote && !isEditing && (
                  <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-700/20 rounded px-3 py-2">
                    <strong>የአስተዳዳሪ ማስታወሻ፦</strong> {item.adminNote}
                  </p>
                )}

                {isEditing && (
                  <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded p-3 space-y-2">
                    <label className="block text-xs font-semibold text-[#143A6B]">
                      የተሰጠው ምላሽ ወይም የውስጥ ማስታወሻ
                    </label>
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="ለምሳሌ፡ በስልክ ተደውሎላቸው ምላሽ ተሰጥቷል።"
                      className="w-full px-3 py-1.5 text-sm bg-white border border-[#D4C29E] rounded text-[#1F1915]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleStatusUpdate(item, 'resolved', noteDraft)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded cursor-pointer"
                      >
                        ምላሽ ተሰጥቷል ብለህ ዝጋ
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 text-xs bg-white border border-[#D4C29E] rounded cursor-pointer"
                      >
                        ተው
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
