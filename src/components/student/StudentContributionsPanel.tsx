import React, { useMemo, useState } from 'react';
import { Coins, Download, Receipt } from 'lucide-react';
import {
  ContributionCategory,
  ContributionPaymentMethod,
  MemberContribution,
} from '../../types';
import { downloadContributionReceiptPdf } from '../../utils/pdfGenerator';

interface StudentContributionsPanelProps {
  contributions: MemberContribution[];
}

const CATEGORY_LABELS: Record<ContributionCategory, string> = {
  monthly_dues: 'ወርሃዊ የአባልነት መዋጮ',
  charity_offering: 'የበጎ አድራጎት / ድጋፍ',
  feast_contribution: 'የበዓልና ጉባኤ መዋጮ',
  building_support: 'የልማት እና ህንጻ አስተዋጽኦ',
  other: 'ሌላ መንፈሳዊ አስተዋጽኦ',
};

const METHOD_LABELS: Record<ContributionPaymentMethod, string> = {
  cash: 'ጥሬ ገንዘብ',
  telebirr: 'ቴሌብር',
  bank_transfer: 'ባንክ ዝውውር',
  other: 'ሌላ',
};

export function StudentContributionsPanel({
  contributions,
}: StudentContributionsPanelProps) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const summary = useMemo(() => {
    const totalEtb = contributions.reduce((sum, c) => sum + (c.amountEtb || 0), 0);
    const duesCount = contributions.filter((c) => c.category === 'monthly_dues').length;
    return { totalEtb, count: contributions.length, duesCount };
  }, [contributions]);

  const handleDownload = async (contrib: MemberContribution) => {
    setDownloadingId(contrib.id);
    setErrorMsg(null);
    try {
      await downloadContributionReceiptPdf(contrib);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ደረሰኙን ማውረድ አልተቻለም።');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B1E1E]">
            ❖ የአባልነት መዋጮ እና ኦፊሴላዊ ዲጂታል ደረሰኝ ❖
          </p>
          <h3 className="text-lg font-bold text-[#0B53A6] mt-0.5">
            የመዋጮ ታሪክ እና ደረሰኞች
          </h3>
          <p className="text-xs text-[#5C4E3D] mt-0.5">
            በገንዘብና ንብረት ክፍል የተመዘገቡ ወርሃዊ መዋጮዎችዎንና PDF ደረሰኞችዎን እዚህ ያግኙ።
          </p>
        </div>

        <div className="flex items-center gap-6">
          <div>
            <span className="text-[11px] text-[#5C4E3D] block">ጠቅላላ መዋጮ</span>
            <span className="font-mono text-xl font-bold tabular-nums text-[#0B53A6]">
              {summary.totalEtb.toLocaleString()} ብር
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5C4E3D] block">ደረሰኞች ብዛት</span>
            <span className="font-mono text-xl font-bold tabular-nums text-emerald-700">
              {summary.count}
            </span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded-md px-4 py-3 text-xs sm:text-sm">
          {errorMsg}
        </div>
      )}

      {contributions.length === 0 ? (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center">
          <Coins className="w-7 h-7 text-[#8B1E1E]/60 mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1F1915]">
            እስካሁን የተመዘገበ የመዋጮ ደረሰኝ የለም።
          </p>
          <p className="text-xs text-[#5C4E3D] mt-1">
            ወርሃዊ መዋጮ ወይም ልገሳ ሲከፍሉ የገንዘብና ንብረት ክፍሉ ሲመዘግበው ደረሰኝዎ ወዲያውኑ እዚህ ይታያል።
          </p>
        </div>
      ) : (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-[#FBF4E2] border-b border-[#DFCFAF] flex items-center justify-between">
            <span className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
              <Receipt className="w-4 h-4" />
              <span>የተመዘገቡ ደረሰኞች ({contributions.length})</span>
            </span>
            <span className="text-[11px] font-mono text-[#5C4E3D] tabular-nums">
              ወርሃዊ መዋጮ፡ {summary.duesCount} ጊዜ
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#FBF4E2]/60 text-[11px] uppercase text-[#5C4E3D] border-b border-[#DFCFAF]">
                <tr>
                  <th className="px-4 py-2.5">ደረሰኝ ቁጥር</th>
                  <th className="px-4 py-2.5">ምድብ</th>
                  <th className="px-4 py-2.5">ወር / ዓላማ</th>
                  <th className="px-4 py-2.5">ዘዴ</th>
                  <th className="px-4 py-2.5">ቀን</th>
                  <th className="px-4 py-2.5 text-right">መጠን (ብር)</th>
                  <th className="px-4 py-2.5 text-right">ደረሰኝ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE3C8]">
                {contributions.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FBF4E2]/40">
                    <td className="px-4 py-3 font-mono font-bold text-[#0B53A6] tabular-nums whitespace-nowrap">
                      {item.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-[#1F1915] font-medium">
                      {CATEGORY_LABELS[item.category]}
                    </td>
                    <td className="px-4 py-3 text-[#4A3E31]">{item.monthLabel}</td>
                    <td className="px-4 py-3 text-[#5C4E3D] whitespace-nowrap">
                      {METHOD_LABELS[item.paymentMethod]}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#5C4E3D] tabular-nums whitespace-nowrap">
                      {item.paidDate}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#1F1915] tabular-nums whitespace-nowrap">
                      {item.amountEtb.toLocaleString()} ብር
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={downloadingId === item.id}
                        onClick={() => void handleDownload(item)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#0B53A6] hover:bg-[#F3E7C9] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {downloadingId === item.id ? 'በማውረድ...' : 'PDF ደረሰኝ'}
                        </span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
