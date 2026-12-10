import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, MessageCircleQuestion, Search, Send, Trash2 } from 'lucide-react';
import { CLASS_LEVEL_LABELS } from '../../data/educationCurriculum';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase';
import {
  answerSpiritualQuestion,
  deleteSpiritualQuestion,
} from '../../services/firestoreService';
import { SpiritualQuestion, SpiritualQuestionCategory } from '../../types';

interface AdminSpiritualQaSectionProps {
  user: User;
  questions: SpiritualQuestion[];
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

const QA_CATEGORY_LABELS: Record<SpiritualQuestionCategory, string> = {
  doctrine: 'ነገረ ሃይማኖት (Doctrine)',
  scripture: 'መጽሐፍ ቅዱስ (Scripture)',
  liturgy: 'ቅዳሴ እና ሥርዓተ ቤተክርስቲያን',
  spiritual_life: 'መንፈሳዊ ሕይወት እና ምግባር',
  church_history: 'የቤተክርስቲያን ታሪክ',
};

export function AdminSpiritualQaSection({
  user,
  questions,
  onNotice,
  onError,
}: AdminSpiritualQaSectionProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'answered' | 'faq'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState('');
  const [editCategory, setEditCategory] = useState<SpiritualQuestionCategory>('doctrine');
  const [publishFaq, setPublishFaq] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingCount = useMemo(
    () => questions.filter((q) => q.status === 'pending').length,
    [questions]
  );
  const faqCount = useMemo(
    () => questions.filter((q) => q.isPublicFaq).length,
    [questions]
  );

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((item) => {
      if (statusFilter === 'pending' && item.status !== 'pending') return false;
      if (statusFilter === 'answered' && item.status !== 'answered') return false;
      if (statusFilter === 'faq' && !item.isPublicFaq) return false;
      if (!qLower) return true;
      return (
        item.questionTitle.toLowerCase().includes(qLower) ||
        item.questionBody.toLowerCase().includes(qLower) ||
        item.studentName.toLowerCase().includes(qLower)
      );
    });
  }, [questions, statusFilter, searchQuery]);

  const openReplyEditor = (item: SpiritualQuestion) => {
    if (activeId === item.id) {
      setActiveId(null);
      return;
    }
    setActiveId(item.id);
    setAnswerDraft(item.answerBody || '');
    setEditCategory(item.category);
    setPublishFaq(item.status === 'answered' ? item.isPublicFaq : true);
  };

  const handleSubmitAnswer = async (e: React.FormEvent, item: SpiritualQuestion) => {
    e.preventDefault();
    setBusyId(item.id);
    try {
      await answerSpiritualQuestion({
        answeredByUid: user.uid,
        answeredByName: user.displayName || user.email || 'የትምህርት ክፍል መምህር',
        staffEmails: [user.email || '', BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean),
        questionId: item.id,
        answerBody: answerDraft,
        category: editCategory,
        isPublicFaq: publishFaq,
      });
      setActiveId(null);
      onNotice?.(
        publishFaq
          ? 'መልሱ ተቀምጦ በተማሪዎች Knowledge Base (FAQ) ላይ ታትሟል።'
          : 'መልሱ ለጠያቂው ተማሪ ብቻ ተልኳል።'
      );
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'መልሱን ማስቀመጥ አልተቻለም።');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">ጠቅላላ ጥያቄዎች</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B53A6] mt-1">
            {questions.length}
          </p>
        </div>
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">መልስ የሚጠብቁ</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#8B1E1E] mt-1">
            {pendingCount}
          </p>
        </div>
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">በFAQ ማህደር የታተሙ</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {faqCount}
          </p>
        </div>
      </div>

      {/* Main Q&A Inbox */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
          <div>
            <h3 className="text-base font-bold text-[#0B53A6] flex items-center gap-2">
              <MessageCircleQuestion className="w-4 h-4 text-[#8B1E1E]" />
              <span>የተማሪዎች መንፈሳዊ ጥያቄና መልስ መድረክ</span>
            </h3>
            <p className="text-xs text-[#5C4E3D] mt-0.5">
              ከተማሪዎች የቀረቡ የሃይማኖትና የመንፈሳዊ ሕይወት ጥያቄዎችን በመመለስ ወደ የጋራ የዕውቀት ማህደር (FAQ) ያሳትሙ።
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#7A6A56] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ጥያቄ ወይም ስም ፈልግ..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FBF4E2]/70 border border-[#D4C29E] rounded-md"
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-[#DFCFAF] pb-3">
          {(
            [
              ['all', `ሁሉም (${questions.length})`],
              ['pending', `መልስ የሚጠብቁ (${pendingCount})`],
              ['answered', `የተመለሱ (${questions.length - pendingCount})`],
              ['faq', `Knowledge Base (${faqCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === key
                  ? 'bg-[#0B53A6] text-white'
                  : 'bg-[#FBF4E2] text-[#4A3E31] hover:bg-[#F3E7C9]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredQuestions.length === 0 ? (
          <p className="text-xs text-[#5C4E3D] text-center py-8">
            በዚህ ምድብ ውስጥ የቀረበ ጥያቄ የለም።
          </p>
        ) : (
          <div className="space-y-3">
            {filteredQuestions.map((item) => {
              const isEditing = activeId === item.id;
              return (
                <div
                  key={item.id}
                  className="border border-[#DFCFAF] rounded-lg p-4 bg-[#FFFDF7] space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-semibold text-[#8B1E1E]">
                        {QA_CATEGORY_LABELS[item.category]} ·{' '}
                        {item.isAnonymous
                          ? `ስውር ጠያቂ (${CLASS_LEVEL_LABELS[item.classLevel]})`
                          : `${item.studentName} (${CLASS_LEVEL_LABELS[item.classLevel]})`}
                      </p>
                      <h4 className="text-sm font-bold text-[#1F1915]">
                        {item.questionTitle}
                      </h4>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <span
                        className={
                          item.status === 'answered'
                            ? 'text-emerald-700'
                            : 'text-[#8B1E1E]'
                        }
                      >
                        {item.status === 'answered' ? '✓ ተመልሷል' : '● መልስ ይጠብቃል'}
                      </span>
                      {item.isPublicFaq && (
                        <span className="text-[#0B53A6]">· FAQ የታተመ</span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#3D3329] whitespace-pre-line leading-relaxed bg-[#FBF4E2]/55 border border-[#DFCFAF] rounded p-3">
                    {item.questionBody}
                  </p>

                  {item.status === 'answered' && item.answerBody && !isEditing && (
                    <div className="bg-emerald-50/50 border border-emerald-200 rounded p-3 space-y-1">
                      <p className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>የመምህር መልስ ({item.answeredByName})</span>
                      </p>
                      <p className="text-xs text-[#1F1915] whitespace-pre-line leading-relaxed">
                        {item.answerBody}
                      </p>
                    </div>
                  )}

                  {isEditing && (
                    <form
                      onSubmit={(e) => handleSubmitAnswer(e, item)}
                      className="bg-[#FBF4E2]/85 border border-[#C9973E]/50 rounded-lg p-3.5 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                            ምድብ
                          </label>
                          <select
                            value={editCategory}
                            onChange={(e) =>
                              setEditCategory(e.target.value as SpiritualQuestionCategory)
                            }
                            className="w-full px-3 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                          >
                            {(
                              Object.keys(QA_CATEGORY_LABELS) as SpiritualQuestionCategory[]
                            ).map((k) => (
                              <option key={k} value={k}>
                                {QA_CATEGORY_LABELS[k]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <label className="flex items-center gap-2 text-xs font-medium text-[#1F1915] pt-4 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={publishFaq}
                            onChange={(e) => setPublishFaq(e.target.checked)}
                            className="rounded border-[#D4C29E]"
                          />
                          <span>ለሁሉም ተማሪዎች በKnowledge Base (FAQ) ይታይ</span>
                        </label>
                      </div>
                      <textarea
                        rows={4}
                        required
                        value={answerDraft}
                        onChange={(e) => setAnswerDraft(e.target.value)}
                        placeholder="መጽሐፍ ቅዱሳዊ እና የአባቶች ትምህርት መሠረት ያለው ግልጽ መልስ ይጻፉ..."
                        className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveId(null)}
                          className="px-3 py-1.5 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] rounded cursor-pointer"
                        >
                          ተው
                        </button>
                        <button
                          type="submit"
                          disabled={busyId === item.id}
                          className="px-4 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{busyId === item.id ? 'በመላክ ላይ...' : 'መልሱን አስቀምጥ'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => openReplyEditor(item)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#0B53A6] rounded hover:bg-[#F3E7C9] cursor-pointer"
                    >
                      {isEditing
                        ? 'መልስ መጻፊያ ዝጋ'
                        : item.status === 'answered'
                        ? 'መልሱን አሻሽል'
                        : 'መልስ ስጥ'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteSpiritualQuestion(item.id);
                          onNotice?.('ጥያቄው ተሰርዟል።');
                        } catch (err) {
                          onError?.(
                            err instanceof Error ? err.message : 'መሰረዝ አልተቻለም።'
                          );
                        }
                      }}
                      className="p-1.5 text-[#8B1E1E] hover:bg-red-50 rounded cursor-pointer"
                      title="ሰርዝ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
