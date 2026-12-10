import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, HelpCircle, MessageCircleQuestion, Search, Send } from 'lucide-react';
import { submitSpiritualQuestion } from '../../services/firestoreService';
import {
  SpiritualQuestion,
  SpiritualQuestionCategory,
  StudentSession,
} from '../../types';

interface StudentSpiritualQaPanelProps {
  studentSession: StudentSession;
  myQuestions: SpiritualQuestion[];
  faqQuestions: SpiritualQuestion[];
}

const QA_CATEGORY_LABELS: Record<SpiritualQuestionCategory, string> = {
  doctrine: 'ነገረ ሃይማኖት (Doctrine)',
  scripture: 'መጽሐፍ ቅዱስ (Scripture)',
  liturgy: 'ቅዳሴ እና ሥርዓተ ቤተክርስቲያን',
  spiritual_life: 'መንፈሳዊ ሕይወት እና ምግባር',
  church_history: 'የቤተክርስቲያን ታሪክ',
};

export function StudentSpiritualQaPanel({
  studentSession,
  myQuestions,
  faqQuestions,
}: StudentSpiritualQaPanelProps) {
  const [viewMode, setViewMode] = useState<'ask_mine' | 'faq'>('ask_mine');
  const [category, setCategory] = useState<SpiritualQuestionCategory>('doctrine');
  const [questionTitle, setQuestionTitle] = useState('');
  const [questionBody, setQuestionBody] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [faqSearch, setFaqSearch] = useState('');
  const [faqCategory, setFaqCategory] = useState<'all' | SpiritualQuestionCategory>('all');

  const filteredFaq = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    return faqQuestions.filter((item) => {
      if (faqCategory !== 'all' && item.category !== faqCategory) return false;
      if (!q) return true;
      return (
        item.questionTitle.toLowerCase().includes(q) ||
        item.questionBody.toLowerCase().includes(q) ||
        item.answerBody.toLowerCase().includes(q)
      );
    });
  }, [faqQuestions, faqCategory, faqSearch]);

  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      await submitSpiritualQuestion({
        studentUid: studentSession.uid,
        studentName: studentSession.fullName,
        classLevel: studentSession.ageGroup,
        category,
        questionTitle,
        questionBody,
        isAnonymous,
      });
      setQuestionTitle('');
      setQuestionBody('');
      setIsAnonymous(false);
      setNotice('ጥያቄዎ ለትምህርት ክፍል መምህራን ተልኳል። መልስ ሲሰጥ እዚህ ይታይዎታል።');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ጥያቄውን መላክ አልተቻለም።');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-switcher */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B1E1E]">
            ❖ መንፈሳዊ ጥያቄና መልስ (Spiritual Q&amp;A Desk) ❖
          </p>
          <h3 className="text-lg font-bold text-[#0B53A6] mt-0.5">
            መንፈሳዊ ጥያቄዎችን ይጠይቁ፤ የታተሙ መልሶችን ያንብቡ
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('ask_mine')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              viewMode === 'ask_mine'
                ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
            }`}
          >
            ጥያቄ ጠይቅ / የእኔ ጥያቄዎች ({myQuestions.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('faq')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              viewMode === 'faq'
                ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
            }`}
          >
            የተመለሱ ጥያቄዎች ማህደር (FAQ · {faqQuestions.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-md px-4 py-3 text-xs sm:text-sm font-medium">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded-md px-4 py-3 text-xs sm:text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {viewMode === 'ask_mine' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Ask Form */}
          <form
            onSubmit={handleAskSubmit}
            className="lg:col-span-5 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4 h-fit"
          >
            <h4 className="text-sm font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
              <MessageCircleQuestion className="w-4 h-4" />
              <span>አዲስ መንፈሳዊ ጥያቄ ይላኩ</span>
            </h4>

            <div>
              <label className="block text-xs font-semibold text-[#3D3329] mb-1">
                የጥያቄው ዘርፍ
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SpiritualQuestionCategory)}
                className="w-full px-3 py-2 text-sm bg-[#FBF4E2] border border-[#DFCFAF] rounded-md focus:outline-none focus:border-[#0B53A6]"
              >
                {Object.entries(QA_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3D3329] mb-1">
                የጥያቄው ርዕስ
              </label>
              <input
                type="text"
                required
                value={questionTitle}
                onChange={(e) => setQuestionTitle(e.target.value)}
                placeholder="ለምሳሌ፡ ስለ ሥርዓተ ቅዳሴ ወይም ስለ ጾም..."
                className="w-full px-3 py-2 text-sm bg-[#FBF4E2] border border-[#DFCFAF] rounded-md focus:outline-none focus:border-[#0B53A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3D3329] mb-1">
                ዝርዝር ጥያቄ
              </label>
              <textarea
                required
                rows={4}
                value={questionBody}
                onChange={(e) => setQuestionBody(e.target.value)}
                placeholder="ጥያቄዎን በግልጽ ይጻፉ..."
                className="w-full px-3 py-2 text-sm bg-[#FBF4E2] border border-[#DFCFAF] rounded-md focus:outline-none focus:border-[#0B53A6]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#3D3329] cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="accent-[#0B53A6]"
              />
              <span>ስሜን ሳይገለጽ (በምስጢር / Anonymous) ይላክ</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'በመላክ ላይ...' : 'ጥያቄውን ላክ'}</span>
            </button>
          </form>

          {/* My Questions List */}
          <div className="lg:col-span-7 space-y-3">
            <h4 className="text-sm font-bold text-[#0B53A6]">
              የእኔ ጥያቄዎች ({myQuestions.length})
            </h4>

            {myQuestions.length === 0 ? (
              <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-7 text-center">
                <HelpCircle className="w-6 h-6 text-[#8B1E1E]/60 mx-auto mb-2" />
                <p className="text-sm font-semibold text-[#1F1915]">
                  እስካሁን የላኩት ጥያቄ የለም።
                </p>
                <p className="text-xs text-[#5C4E3D] mt-1">
                  መንፈሳዊ ጥያቄዎች ካሉዎት በግራ በኩል ባለው ቅጽ መላክ ይችላሉ።
                </p>
              </div>
            ) : (
              myQuestions.map((q) => (
                <div
                  key={q.id}
                  className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#8B1E1E]">
                      ❖ {QA_CATEGORY_LABELS[q.category]}
                      {q.isAnonymous ? ' · ስም የተደበቀ' : ''}
                    </span>
                    {q.status === 'answered' ? (
                      <span className="font-semibold text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>ተመልሷል</span>
                      </span>
                    ) : (
                      <span className="font-semibold text-[#0B53A6] inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>ምላሽ በመጠበቅ ላይ</span>
                      </span>
                    )}
                  </div>
                  <h5 className="text-sm sm:text-base font-bold text-[#1F1915]">
                    {q.questionTitle}
                  </h5>
                  <p className="text-xs sm:text-sm text-[#4A3E31] whitespace-pre-line">
                    {q.questionBody}
                  </p>
                  {q.status === 'answered' && q.answerBody && (
                    <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-md p-3.5 space-y-1">
                      <p className="text-[11px] font-bold text-[#0B53A6]">
                        የመምህር መልስ ({q.answeredByName || 'የትምህርት ክፍል'}):
                      </p>
                      <p className="text-xs sm:text-sm text-[#1F1915] whitespace-pre-line leading-relaxed">
                        {q.answerBody}
                      </p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* Knowledge Base / Public FAQ Tab */
        <div className="space-y-4">
          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                placeholder="በጥያቄ ወይም በመልስ ይዘት ይፈልጉ..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#FBF4E2] border border-[#DFCFAF] rounded-md focus:outline-none focus:border-[#0B53A6]"
              />
            </div>
            <select
              value={faqCategory}
              onChange={(e) =>
                setFaqCategory(e.target.value as 'all' | SpiritualQuestionCategory)
              }
              className="px-3 py-2 text-sm bg-[#FBF4E2] border border-[#DFCFAF] rounded-md focus:outline-none focus:border-[#0B53A6]"
            >
              <option value="all">ሁሉም ዘርፎች ({faqQuestions.length})</option>
              {Object.entries(QA_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {filteredFaq.length === 0 ? (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center">
              <p className="text-sm font-semibold text-[#1F1915]">
                ከፍለጋዎ ጋር የሚስማማ የታተመ መልስ አልተገኘም።
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredFaq.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#8B1E1E]">
                      ❖ {QA_CATEGORY_LABELS[item.category]}
                    </span>
                    <span className="text-[#5C4E3D]">
                      መላሽ፡ {item.answeredByName || 'የትምህርት ክፍል'}
                    </span>
                  </div>
                  <h5 className="text-base font-bold text-[#0B53A6]">
                    {item.questionTitle}
                  </h5>
                  <p className="text-xs sm:text-sm text-[#4A3E31] whitespace-pre-line">
                    {item.questionBody}
                  </p>
                  <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-md p-4">
                    <p className="text-xs font-bold text-[#8B1E1E] mb-1">መልስ፡</p>
                    <p className="text-xs sm:text-sm text-[#1F1915] whitespace-pre-line leading-relaxed">
                      {item.answerBody}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
