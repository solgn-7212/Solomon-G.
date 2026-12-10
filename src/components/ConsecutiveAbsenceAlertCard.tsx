import React from 'react';
import { AlertTriangle, UserCheck } from 'lucide-react';
import { CLASS_LEVEL_LABELS } from '../data/educationCurriculum';
import { ConsecutiveAbsenceAlert } from '../types';

interface ConsecutiveAbsenceAlertCardProps {
  alerts: ConsecutiveAbsenceAlert[];
  title?: string;
  subtitle?: string;
}

export function ConsecutiveAbsenceAlertCard({
  alerts,
  title = 'ተከታታይ የቀሩ ተማሪዎች ክትትል (2+ ቀናት)',
  subtitle = 'በቅርብ ተከታታይ ክፍለ-ጊዜያት ያለ ፍቃድ የቀሩ ተማሪዎች በክፍላቸው ተለይተው እዚህ ይታያሉ።',
}: ConsecutiveAbsenceAlertCardProps) {
  return (
    <div className="bg-white border border-[#DFCFAF] rounded-xl overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 bg-[#FAF7F0] border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#8B1E1E] shrink-0" />
          <div>
            <h4 className="text-sm font-bold text-[#143A6B]">{title}</h4>
            <p className="text-[11px] text-[#5C4E3D]">{subtitle}</p>
          </div>
        </div>
        <span className="text-xs font-mono font-bold text-[#8B1E1E] tabular-nums">
          {alerts.length} ተማሪዎች
        </span>
      </div>

      {alerts.length === 0 ? (
        <div className="p-5 flex items-center gap-2.5 text-xs text-emerald-800 bg-emerald-50/40">
          <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>በቅርብ ጊዜ በተከታታይ 2 እና ከዚያ በላይ ቀናት የቀረ ተማሪ የለም።</span>
        </div>
      ) : (
        <div className="divide-y divide-[#DFCFAF]">
          {alerts.map((item) => (
            <div
              key={item.studentUid}
              className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FAF7F0]/50"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#1F1915]">{item.studentName}</span>
                  {item.baptismalName && (
                    <span className="text-xs text-[#5C4E3D]">({item.baptismalName})</span>
                  )}
                </div>
                <p className="text-xs text-[#5C4E3D] flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#143A6B]">
                    {CLASS_LEVEL_LABELS[item.classLevel] || item.classLevel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      item.studyMode === 'distance'
                        ? 'font-semibold text-[#8B1E1E]'
                        : 'text-[#4A3E31]'
                    }
                  >
                    {item.studyMode === 'distance'
                      ? 'የርቀት (በ15 ቀን እሑድ — 2 ቀን መቅረት = 1 ወር!)'
                      : 'መደበኛ (ቅዳሜና እሑድ)'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>የመጨረሻ የቀሩበት ቀን፡ {item.lastAbsentDate}</span>
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0 text-xs font-mono tabular-nums">
                <span className="font-bold text-[#8B1E1E]">
                  ተከታታይ {item.consecutiveAbsences} ቀን
                </span>
                <span className="text-[#5C4E3D]">
                  ጠቅላላ የቀሩት፡ {item.totalAbsences}/{item.totalSessions}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
