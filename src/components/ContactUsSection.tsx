import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Phone,
  Send,
} from 'lucide-react';
import { UI_COPY } from '../data/translations';
import { submitContactMessage } from '../services/firestoreService';

export function ContactUsSection() {
  const t = UI_COPY.am.register;
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRefId, setSubmittedRefId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const refId = await submitContactMessage({
        fullName,
        phone,
        email,
        subject,
        message,
      });
      setSubmittedRefId(refId);
      setFullName('');
      setPhone('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'መልእክቱን መላክ አልተቻለም። እባክዎ ደግመው ይሞክሩ።'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DFCFAF]">
      {/* Left Column: Direct Parish & Secretariat Information */}
      <div className="lg:col-span-5 bg-[#FBF4E2]/70 p-6 sm:p-8 flex flex-col justify-between space-y-6">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-bold text-[#8B1E1E] mb-1">
              ❖ ያግኙን · መልእክት መላኪያ ❖
            </p>
            <h1 className="text-2xl font-bold text-[#143A6B]">{t.contactTitle}</h1>
            <p className="text-sm text-[#52473A] leading-relaxed mt-2">
              ስለ ሰንበት ት/ቤቱ ትምህርቶች፣ ስለ ተማሪዎች ምዝገባ፣ ስለ ጉባኤያት ወይም ማንኛውም መንፈሳዊ ጉዳይ ጥያቄ ካለዎት በዚህ ቅጽ መልእክት ይላኩልን።
            </p>
          </div>

          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] text-sm">
            <div className="p-4 flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#8B1E1E] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#143A6B]">{t.addressLabel}</p>
                <p className="text-[#2C241E] mt-0.5">{t.addressValue}</p>
              </div>
            </div>

            <div className="p-4 flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#8B1E1E] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#143A6B]">ሳምንታዊ ጉባኤ</p>
                <p className="text-[#2C241E] mt-0.5">{UI_COPY.am.utility.gubaeHours}</p>
              </div>
            </div>

            <div className="p-4 flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#8B1E1E] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#143A6B]">{t.officeHoursLabel}</p>
                <p className="text-[#2C241E] mt-0.5">{t.officeHoursValue}</p>
              </div>
            </div>

            <div className="p-4 flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#8B1E1E] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#143A6B]">የአገልግሎት ምላሽ</p>
                <p className="text-xs text-[#52473A] mt-0.5 leading-relaxed">
                  የተላኩ መልእክቶች በቀጥታ ለሰንበት ት/ቤቱ ጽ/ቤትና አስተዳደር ይደርሳሉ፤ በተጠቀሰው ስልክ ወይም ኢሜይል ምላሽ ይሰጥዎታል።
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-4 text-xs text-[#4A3E31] leading-relaxed">
          <p className="font-bold text-[#143A6B] mb-1">{t.supportTitle}</p>
          <p>{t.supportDesc}</p>
        </div>
      </div>

      {/* Right Column: Validated Inquiry Form */}
      <div className="lg:col-span-7 bg-[#FFFDF7] p-6 sm:p-8">
        {submittedRefId ? (
          <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-6 sm:p-8 text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-emerald-950">
                መልእክትዎ በተሳካ ሁኔታ ተልኳል!
              </h2>
              <p className="text-sm text-emerald-900">
                የሰንበት ት/ቤቱ አስተዳደር መልእክትዎን ተቀብሎ በቅርቡ ምላሽ ይሰጥዎታል።
              </p>
              <p className="text-xs font-mono text-emerald-800 pt-1">
                መለያ ቁጥር፡ {submittedRefId.slice(0, 10).toUpperCase()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSubmittedRefId(null)}
              className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] cursor-pointer"
            >
              ሌላ መልእክት ላክ
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="border-b border-[#DFCFAF] pb-3">
              <h2 className="text-xl font-bold text-[#143A6B]">ቀጥታ መልእክት መላኪያ ቅጽ</h2>
              <p className="text-xs text-[#5C4E3D] mt-0.5">
                ምላሽ እንዲደርስዎ ቢያንስ ስልክ ቁጥር ወይም ኢሜይል አድራሻ ያስገቡ።
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-md text-xs sm:text-sm text-[#8B1E1E] font-medium"
              >
                {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="contact-name" className="block text-xs font-semibold text-[#2C241E]">
                ሙሉ ስም *
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="ለምሳሌ፡ አቶ ዳዊት ተክለ"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none text-[#1F1915]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#2C241E]">
                  ስልክ ቁጥር
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912345678"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none text-[#1F1915]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-email" className="block text-xs font-semibold text-[#2C241E]">
                  ኢሜይል አድራሻ
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none text-[#1F1915]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#2C241E]">
                የመልእክቱ ርዕስ *
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="ለምሳሌ፡ ስለ አዲስ ተማሪ ምዝገባ"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none text-[#1F1915]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-body" className="block text-xs font-semibold text-[#2C241E]">
                ዝርዝር መልእክት *
              </label>
              <textarea
                id="contact-body"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="መልእክትዎን ወይም ጥያቄዎን እዚህ ይጻፉ..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none text-[#1F1915]"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'በመላክ ላይ...' : 'መልእክቱን ላክ'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
