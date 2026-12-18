import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Square,
  User as UserIcon,
  X,
} from 'lucide-react';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../data/educationCurriculum';
import { DEPT_WORKSPACE_CONFIGS } from '../data/departmentWorkspaces';
import { fetchStudentAccountsPage } from '../services/firestoreService';
import {
  ClassLevelKey,
  OfficialDepartment,
  StudentAccount,
  StudentAccountStatus,
} from '../types';
import { EthiopianCrossMark } from './ManuscriptOrnaments';

interface AdminStudentIdCardStudioProps {
  initialFocusedStudent?: StudentAccount | null;
  onClearFocusedStudent?: () => void;
  onOpenDossier?: (student: StudentAccount) => void;
}

const STUDIO_PAGE_SIZE = 30;

function formatCardCode(studentId: string): string {
  const digits = studentId.replace(/^stu_/, '');
  return `DTKM-${digits.slice(-8)}`;
}

function buildStudentQrPayload(student: StudentAccount, academicYear: string): string {
  const clsLabel = CLASS_LEVEL_LABELS[normalizeClassLevel(student.ageGroup)];
  const lines = [
    'DTKM-SS-ID',
    `UID:${student.id}`,
    `NAME:${student.fullName}`,
    `BAPTISM:${student.baptismalName || '-'}`,
    `CLASS:${clsLabel}`,
    `PHONE:${student.phone}`,
    `STATUS:${student.status.toUpperCase()}`,
    `YEAR:${academicYear}`,
  ];
  return lines.join('\n');
}

function getDepartmentLabelAm(dept: OfficialDepartment | 'general'): string {
  if (dept === 'general') return 'ጠቅላላ አባል';
  return DEPT_WORKSPACE_CONFIGS[dept]?.nameAm || dept;
}

function getStatusBadgeInfo(status: StudentAccountStatus): {
  labelAm: string;
  glyph: string;
  cls: string;
} {
  switch (status) {
    case 'approved':
      return {
        labelAm: 'የጸደቀ አባል',
        glyph: '✓',
        cls: 'text-emerald-800 bg-emerald-50 border-emerald-300',
      };
    case 'reviewed':
      return {
        labelAm: 'በግምገማ ላይ',
        glyph: '◎',
        cls: 'text-[#0B53A6] bg-blue-50 border-blue-200',
      };
    case 'rejected':
      return {
        labelAm: 'ውድቅ የተደረገ',
        glyph: '✕',
        cls: 'text-[#8B1E1E] bg-[#FDF2F2] border-[#8B1E1E]/35',
      };
    case 'archived':
      return {
        labelAm: 'በማህደር (ተመርቋል)',
        glyph: '◫',
        cls: 'text-[#5C4E3D] bg-[#F4EFE4] border-[#C9973E]/60',
      };
    default:
      return {
        labelAm: 'በመጠባበቅ ላይ',
        glyph: '◷',
        cls: 'text-amber-900 bg-amber-50 border-amber-300',
      };
  }
}

interface StudentQrSvgProps {
  value: string;
  className?: string;
  title?: string;
}

function StudentQrSvg({ value, className = 'w-16 h-16', title }: StudentQrSvgProps) {
  const { modulesCount, activeCells } = useMemo(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const size = qr.modules.size;
      const data = qr.modules.data;
      const cells: Array<{ x: number; y: number }> = [];
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          if (data[y * size + x]) {
            cells.push({ x, y });
          }
        }
      }
      return { modulesCount: size, activeCells: cells };
    } catch {
      return { modulesCount: 21, activeCells: [] };
    }
  }, [value]);

  const quiet = 2;
  const vbSize = modulesCount + quiet * 2;

  return (
    <svg
      viewBox={`0 0 ${vbSize} ${vbSize}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={title || 'Student Verification QR Code'}
      className={className}
    >
      <rect x={0} y={0} width={vbSize} height={vbSize} fill="#FFFFFF" />
      {activeCells.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x + quiet}
          y={cell.y + quiet}
          width={1}
          height={1}
          fill="#111827"
        />
      ))}
    </svg>
  );
}

interface StudentIdCardFaceProps {
  student: StudentAccount;
  academicYear: string;
  side: 'front' | 'back';
}

function StudentIdCardFace({ student, academicYear, side }: StudentIdCardFaceProps) {
  const p = student.profile;
  const classLabel = CLASS_LEVEL_LABELS[normalizeClassLevel(student.ageGroup)];
  const deptLabel = getDepartmentLabelAm(student.department);
  const statusInfo = getStatusBadgeInfo(student.status);
  const qrPayload = useMemo(
    () => buildStudentQrPayload(student, academicYear),
    [student, academicYear]
  );

  if (side === 'back') {
    const residence = [p?.subCity, p?.woreda ? `ወረዳ ${p.woreda}` : '', p?.neighborhood]
      .filter(Boolean)
      .join(' · ');

    return (
      <article
        aria-label={`${student.fullName} ID Card Back`}
        className="student-id-card relative w-[85.6mm] h-[54mm] bg-[#FFFDF7] border border-[#7A5328] rounded-[3mm] overflow-hidden flex flex-col justify-between text-[#1F1915] select-none shrink-0"
      >
        {/* Top Back Header */}
        <div className="bg-[#183A66] text-white px-[3.2mm] py-[1.6mm] border-b-[0.5mm] border-[#C9973E] flex items-center justify-between gap-2">
          <span className="text-[6.8pt] font-bold tracking-wide truncate">
            ❖ በኢ/ኦ/ተ/ቤ/ክ የደብረ ታቦር ቅዱስ ሚካኤል ሰ/ት/ቤት ❖
          </span>
          <span className="text-[6pt] font-mono tabular-nums text-amber-200 shrink-0">
            {formatCardCode(student.id)}
          </span>
        </div>

        {/* Back Body */}
        <div className="flex-1 px-[3.2mm] py-[2.2mm] flex items-stretch justify-between gap-[2.8mm] bg-[#FBF4E2]/45">
          <div className="flex-1 min-w-0 flex flex-col justify-between text-[6.6pt] leading-[1.35]">
            <div className="space-y-[1mm]">
              <div className="border-b border-[#DFCFAF] pb-[0.8mm]">
                <span className="text-[#8B1E1E] font-bold block text-[6pt]">
                  የአደጋ ጊዜ ተጠሪ (Emergency Contact)
                </span>
                <p className="font-bold text-[#1F1915] truncate">
                  {p?.emergencyName || '—'}
                  {p?.emergencyRelation ? ` (${p.emergencyRelation})` : ''}
                </p>
                <p className="font-mono tabular-nums text-[#0B53A6] font-semibold">
                  {p?.emergencyPhone || student.phone}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-[2mm]">
                <div className="min-w-0">
                  <span className="text-[#5C4E3D] block text-[5.8pt]">የንስሐ አባት</span>
                  <span className="font-semibold text-[#1F1915] block truncate">
                    {p?.confessorName || '—'}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[#5C4E3D] block text-[5.8pt]">ጾታ እና ዕድሜ</span>
                  <span className="font-semibold text-[#1F1915] tabular-nums block truncate">
                    {student.gender === 'male'
                      ? 'ወንድ'
                      : student.gender === 'female'
                      ? 'ሴት'
                      : '—'}
                    {typeof student.age === 'number' ? ` · ${student.age} ዓመት` : ''}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[#5C4E3D] block text-[5.8pt]">አድራሻ</span>
                <span className="font-medium text-[#1F1915] block truncate">
                  {residence || 'ደብረ ታቦር፣ ኢትዮጵያ'}
                </span>
              </div>
            </div>

            <div className="pt-[1mm] border-t border-dashed border-[#8D6127]/60 flex items-end justify-between gap-2">
              <div>
                <p className="text-[5.5pt] text-[#5C4E3D]">
                  ይህ መታወቂያ የሰንበት ት/ቤቱ ንብረት ነው፤ ከተገኘ ለጽ/ቤቱ ይመልሱ።
                </p>
              </div>
              <div className="text-center shrink-0">
                <div className="w-[20mm] border-b border-[#5C4E3D]/70 mb-[0.5mm]" />
                <span className="text-[5.2pt] font-semibold text-[#4A3E31] block">
                  የጽ/ቤቱ ማኅተም እና ፊርማ
                </span>
              </div>
            </div>
          </div>

          {/* Larger Back QR Verification Column */}
          <div className="w-[22mm] shrink-0 flex flex-col items-center justify-center border border-[#DFCFAF] rounded-[1.5mm] bg-white p-[1.2mm]">
            <StudentQrSvg
              value={qrPayload}
              className="w-[18.5mm] h-[18.5mm]"
              title={`QR Verification for ${student.fullName}`}
            />
            <span className="text-[5.2pt] font-mono tabular-nums font-bold text-[#183A66] mt-[0.8mm] truncate max-w-full">
              {student.id}
            </span>
          </div>
        </div>

        {/* Bottom Crimson Band */}
        <div className="bg-[#8B1E1E] text-white px-[3.2mm] py-[1mm] flex items-center justify-between text-[5.8pt]">
          <span>ምድብ ሦስት አጥቢያ መዋቅር</span>
          <span className="font-mono tabular-nums">ዘመን፡ {academicYear}</span>
        </div>
      </article>
    );
  }

  return (
    <article
      aria-label={`${student.fullName} ID Card Front`}
      className="student-id-card relative w-[85.6mm] h-[54mm] bg-[#FFFDF7] border border-[#7A5328] rounded-[3mm] overflow-hidden flex flex-col justify-between text-[#1F1915] select-none shrink-0"
    >
      {/* Top Royal Cobalt & Gold School Brand Header */}
      <div className="bg-[#183A66] text-white px-[3mm] py-[1.7mm] border-b-[0.7mm] border-[#C9973E] flex items-center gap-[2.2mm]">
        <span className="w-[7.5mm] h-[7.5mm] rounded-full bg-[#FFFDF7] border border-[#C9973E] overflow-hidden flex items-center justify-center shrink-0">
          <EthiopianCrossMark className="w-full h-full border-0" />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[7.3pt] font-bold text-white truncate">
            የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት
          </p>
          <p className="text-[5.5pt] text-amber-200 tracking-wide truncate">
            Debre Tabor Kidus Mikael Sunday School · የተማሪ መታወቂያ
          </p>
        </div>
        <span className="text-[5.8pt] font-mono tabular-nums font-bold bg-[#8B1E1E] text-white px-[1.5mm] py-[0.5mm] rounded-[1mm] border border-[#C9973E]/60 shrink-0">
          {academicYear}
        </span>
      </div>

      {/* Main Card Identity Grid */}
      <div className="flex-1 px-[3mm] py-[2.2mm] flex items-stretch gap-[2.5mm] bg-gradient-to-br from-[#FFFDF7] via-[#FBF4E2]/55 to-[#F3E7C9]/45">
        {/* Left: 3x4 Passport Photo + ID Code */}
        <div className="w-[19mm] shrink-0 flex flex-col items-center justify-between gap-[1mm]">
          <div className="w-[18.5mm] h-[23.5mm] rounded-[1.5mm] border-[0.45mm] border-[#C9973E] bg-[#FBF4E2] overflow-hidden flex items-center justify-center">
            {p?.photoDataUrl ? (
              <img
                src={p.photoDataUrl}
                alt={student.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-[#8B7A63] gap-[0.8mm]">
                <UserIcon className="w-[6mm] h-[6mm]" />
                <span className="text-[4.8pt] font-semibold">ጉርድ ፎቶ</span>
              </div>
            )}
          </div>
          <div className="w-full text-center bg-[#FBF4E2] border border-[#D4C29E] rounded-[1mm] py-[0.5mm] px-[0.8mm]">
            <span className="block text-[4.8pt] text-[#5C4E3D] leading-none">መለያ ቁጥር</span>
            <span className="block text-[6pt] font-mono tabular-nums font-bold text-[#183A66] leading-tight truncate mt-[0.4mm]">
              {formatCardCode(student.id)}
            </span>
          </div>
        </div>

        {/* Center: Registration Details */}
        <div className="flex-1 min-w-0 flex flex-col justify-between py-[0.2mm]">
          <div className="space-y-[1mm]">
            <div>
              <span className="text-[5.5pt] font-semibold text-[#8B1E1E] block leading-none">
                ሙሉ ስም (Full Name)
              </span>
              <p className="text-[8.2pt] font-bold text-[#1F1915] leading-tight truncate mt-[0.4mm]">
                {student.fullName}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-[1.5mm] gap-y-[0.9mm] text-[6.3pt]">
              <div className="min-w-0">
                <span className="text-[5.2pt] text-[#5C4E3D] block leading-none">
                  የክርስትና ስም
                </span>
                <span className="font-semibold text-[#183A66] block truncate mt-[0.3mm]">
                  {student.baptismalName || '—'}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[5.2pt] text-[#5C4E3D] block leading-none">
                  የትምህርት ክፍል
                </span>
                <span className="font-semibold text-[#1F1915] block truncate mt-[0.3mm]">
                  {classLabel}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[5.2pt] text-[#5C4E3D] block leading-none">ስልክ ቁጥር</span>
                <span className="font-mono tabular-nums font-semibold text-[#183A66] block truncate mt-[0.3mm]">
                  {student.phone}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[5.2pt] text-[#5C4E3D] block leading-none">
                  የአገልግሎት ክፍል
                </span>
                <span className="font-semibold text-[#1F1915] block truncate mt-[0.3mm]">
                  {deptLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-[1mm] border-t border-[#DFCFAF] flex items-center justify-between gap-1.5">
            <span
              className={`inline-flex items-center gap-[0.8mm] px-[1.5mm] py-[0.35mm] text-[5.4pt] font-bold rounded-[0.8mm] border ${statusInfo.cls}`}
            >
              <span>{statusInfo.glyph}</span>
              <span>{statusInfo.labelAm}</span>
            </span>
            <span className="text-[5.2pt] font-mono tabular-nums text-[#5C4E3D] truncate">
              {student.id}
            </span>
          </div>
        </div>

        {/* Right: Scannable Vector QR Code */}
        <div className="w-[18.5mm] shrink-0 flex flex-col items-center justify-between">
          <div className="p-[1mm] bg-white border border-[#C9973E] rounded-[1.2mm] flex flex-col items-center">
            <StudentQrSvg
              value={qrPayload}
              className="w-[15.5mm] h-[15.5mm]"
              title={`QR Code for ${student.fullName}`}
            />
            <span className="text-[4.8pt] font-bold text-[#183A66] mt-[0.5mm] tracking-tight">
              QR ማረጋገጫ
            </span>
          </div>
          <p className="text-[4.8pt] text-center text-[#5C4E3D] leading-tight">
            በስካነር
            <br />
            ያረጋግጡ
          </p>
        </div>
      </div>

      {/* Bottom Crimson Filigree Strip */}
      <div className="bg-[#8B1E1E] text-white px-[3mm] py-[0.95mm] flex items-center justify-between text-[5.5pt] border-t border-[#C9973E]/70">
        <span>በኢ/ኦ/ተ/ቤ/ክ የሰንበት ት/ቤቶች አንድነት</span>
        <span className="font-mono tabular-nums font-semibold">ደብረ ታቦር፣ ኢትዮጵያ</span>
      </div>
    </article>
  );
}

export function AdminStudentIdCardStudio({
  initialFocusedStudent = null,
  onClearFocusedStudent,
  onOpenDossier,
}: AdminStudentIdCardStudioProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentAccountStatus>('approved');
  const [classFilter, setClassFilter] = useState<'all' | ClassLevelKey>('all');

  const [pagedStudents, setPagedStudents] = useState<StudentAccount[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageCursors, setPageCursors] = useState<
    (QueryDocumentSnapshot<DocumentData> | null)[]
  >([null]);
  const [nextCursor, setNextCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  // Selected queue keyed by student.id -> StudentAccount so selections persist across pagination
  const [selectedMap, setSelectedMap] = useState<Record<string, StudentAccount>>({});

  // Print customization options
  const [academicYearLabel, setAcademicYearLabel] = useState('2019 ዓ.ም.');
  const [cardSidesMode, setCardSidesMode] = useState<'front_only' | 'front_and_back'>(
    'front_and_back'
  );
  const [showQrPayloadInspector, setShowQrPayloadInspector] = useState(false);

  // When launched from a specific student row/dossier, pre-select that student cleanly
  useEffect(() => {
    if (!initialFocusedStudent) return;
    setSelectedMap((prev) => ({
      ...prev,
      [initialFocusedStudent.id]: initialFocusedStudent,
    }));
  }, [initialFocusedStudent]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 260);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setPageIndex(0);
    setPageCursors([null]);
    setNextCursor(null);
  }, [statusFilter, classFilter, debouncedSearch]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchStudentAccountsPage({
      pageSize: STUDIO_PAGE_SIZE,
      cursor: pageCursors[pageIndex] ?? null,
      statusFilter,
      classFilter,
      searchQuery: debouncedSearch,
    })
      .then((res) => {
        if (cancelled) return;
        setPagedStudents(res.items);
        setNextCursor(res.lastDoc);
        setHasMore(res.hasMore);
      })
      .catch(() => {
        if (!cancelled) {
          setPagedStudents([]);
          setHasMore(false);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pageIndex, pageCursors, statusFilter, classFilter, debouncedSearch, reloadTick]);

  const selectedStudents = useMemo(() => Object.values(selectedMap), [selectedMap]);

  const allShownSelected = useMemo(
    () =>
      pagedStudents.length > 0 &&
      pagedStudents.every((s) => Boolean(selectedMap[s.id])),
    [pagedStudents, selectedMap]
  );

  const toggleStudentSelection = (student: StudentAccount) => {
    setSelectedMap((prev) => {
      if (prev[student.id]) {
        const copy = { ...prev };
        delete copy[student.id];
        return copy;
      }
      return { ...prev, [student.id]: student };
    });
  };

  const handleToggleSelectPage = () => {
    if (allShownSelected) {
      setSelectedMap((prev) => {
        const copy = { ...prev };
        for (const s of pagedStudents) {
          delete copy[s.id];
        }
        return copy;
      });
    } else {
      setSelectedMap((prev) => {
        const copy = { ...prev };
        for (const s of pagedStudents) {
          copy[s.id] = s;
        }
        return copy;
      });
    }
  };

  const handleClearAllSelected = () => {
    setSelectedMap({});
    if (onClearFocusedStudent) onClearFocusedStudent();
  };

  const handlePrintSelected = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Studio Header & Primary Print Toolbar (hidden when printing) */}
      <div className="print:hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#DFCFAF] pb-4">
        <div>
          <p className="text-xs font-bold text-[#8B1E1E]">
            ❖ የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት ❖
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0B53A6] mt-0.5 flex items-center gap-2">
            <CreditCard className="w-5 h-5 shrink-0" />
            <span>የተማሪዎች መታወቂያ ካርድ ማተሚያ (Student ID Cards & QR)</span>
          </h2>
          <p className="text-xs text-[#4A3E31] mt-1 leading-relaxed">
            ከተመዘገቡት ተማሪዎች መረጃ ጋር የትምህርት ቤቱን አርማ እና የQR ማረጋገጫ ኮድ የያዙ የህትመት መታወቂያ ካርዶችን (CR80) በቀላሉ ያዘጋጁ።
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowQrPayloadInspector((v) => !v)}
            className={`px-3 py-2 text-xs font-semibold rounded-md border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              showQrPayloadInspector
                ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                : 'bg-[#FBF4E2] text-[#1F1915] border-[#D4C29E] hover:bg-[#F3E7C9]'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>የQR መረጃ አሳይ</span>
          </button>

          <button
            type="button"
            disabled={selectedStudents.length === 0}
            onClick={handlePrintSelected}
            className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>
              የተመረጡትን አትም ({selectedStudents.length})
            </span>
          </button>
        </div>
      </div>

      {/* Controls Grid: Card Settings + Student Picker (hidden when printing) */}
      <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Student Picker Directory (5 cols) */}
        <div className="xl:col-span-5 border border-[#DFCFAF] rounded-lg bg-[#FFFDF7] overflow-hidden">
          <div className="bg-[#FBF4E2] px-4 py-3 border-b border-[#DFCFAF] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0B53A6]">
                1. ተማሪዎችን ይምረጡ ({pagedStudents.length})
              </h3>
              <button
                type="button"
                onClick={() => setReloadTick((t) => t + 1)}
                disabled={loading}
                className="p-1.5 bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#0B53A6] hover:bg-[#F3E7C9] cursor-pointer disabled:opacity-50"
                title="ዝርዝሩን አድስ"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="በስም፣ በስልክ (09...) ወይም stu_... ይፈልጉ"
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Status Filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | StudentAccountStatus)}
                className="px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
              >
                <option value="approved">የጸደቁ ተማሪዎች ብቻ</option>
                <option value="all">ሁሉም ሁኔታዎች</option>
                <option value="pending">ማጽደቂያ የሚጠብቁ</option>
                <option value="reviewed">በግምገማ ላይ</option>
                <option value="rejected">ውድቅ የተደረገ</option>
              </select>

              <select
                aria-label="Class Filter"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value as 'all' | ClassLevelKey)}
                className="px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
              >
                <option value="all">ሁሉም የትምህርት ክፍሎች</option>
                <option value="kedamay">{CLASS_LEVEL_LABELS.kedamay}</option>
                <option value="kaelay">{CLASS_LEVEL_LABELS.kaelay}</option>
                <option value="salsay">{CLASS_LEVEL_LABELS.salsay}</option>
                <option value="rabay">{CLASS_LEVEL_LABELS.rabay}</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                disabled={pagedStudents.length === 0}
                onClick={handleToggleSelectPage}
                className="px-2.5 py-1 font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#0B53A6] hover:bg-[#F3E7C9] disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {allShownSelected ? (
                  <>
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>የዚህን ገጽ ምርጫ አንሳ</span>
                  </>
                ) : (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    <span>በገጹ ላይ ያሉትን ሁሉ ምረጥ</span>
                  </>
                )}
              </button>

              {selectedStudents.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllSelected}
                  className="text-[#8B1E1E] font-semibold hover:underline cursor-pointer"
                >
                  ምርጫ አጽዳ ({selectedStudents.length})
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-[#DFCFAF] max-h-[540px] overflow-y-auto brana-scroll">
            {loading && pagedStudents.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#5C4E3D]">
                የተማሪዎች መዝገብ ከዳታቤዝ በመጫን ላይ ነው...
              </div>
            ) : pagedStudents.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#5C4E3D]">
                በተመረጠው ማጣሪያ የተመዘገበ ተማሪ አልተገኘም።
              </div>
            ) : (
              pagedStudents.map((stu) => {
                const isSelected = Boolean(selectedMap[stu.id]);
                const statusInfo = getStatusBadgeInfo(stu.status);
                return (
                  <div
                    key={stu.id}
                    className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                      isSelected ? 'bg-[#FBF4E2]' : 'hover:bg-[#FBF4E2]/45'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleStudentSelection(stu)}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <span
                        className={`shrink-0 ${
                          isSelected ? 'text-[#0B53A6]' : 'text-[#8B7A63]'
                        }`}
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </span>

                      {stu.profile?.photoDataUrl ? (
                        <img
                          src={stu.profile.photoDataUrl}
                          alt={stu.fullName}
                          className="w-8 aspect-[3/4] object-cover rounded border border-[#C9973E] shrink-0"
                        />
                      ) : (
                        <div className="w-8 aspect-[3/4] rounded border border-[#D4C29E] bg-[#FBF4E2] flex items-center justify-center text-[#8B7A63] shrink-0">
                          <UserIcon className="w-3.5 h-3.5" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#1F1915] truncate">
                          {stu.fullName}
                        </p>
                        <p className="text-[11px] text-[#5C4E3D] truncate">
                          <span className="font-mono tabular-nums text-[#0B53A6]">
                            {stu.phone}
                          </span>
                          {' · '}
                          <span>{CLASS_LEVEL_LABELS[normalizeClassLevel(stu.ageGroup)]}</span>
                        </p>
                      </div>
                    </button>

                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${statusInfo.cls}`}
                    >
                      {statusInfo.glyph}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {(pageIndex > 0 || hasMore) && (
            <div className="px-3.5 py-2.5 bg-[#FBF4E2]/70 border-t border-[#DFCFAF] flex items-center justify-between text-xs">
              <span className="font-mono tabular-nums text-[#5C4E3D]">
                ገጽ {pageIndex + 1}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pageIndex === 0 || loading}
                  onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                  className="px-2.5 py-1 bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>ቀዳሚ</span>
                </button>
                <button
                  type="button"
                  disabled={!hasMore || !nextCursor || loading}
                  onClick={() => {
                    if (!nextCursor) return;
                    const nextIdx = pageIndex + 1;
                    setPageCursors((prev) => {
                      const copy = [...prev];
                      copy[nextIdx] = nextCursor;
                      return copy;
                    });
                    setPageIndex(nextIdx);
                  }}
                  className="px-2.5 py-1 bg-[#0B53A6] text-white rounded hover:bg-[#09458B] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>ቀጣይ</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Card Format Controls & Live Preview Summary (7 cols) */}
        <div className="xl:col-span-7 space-y-4">
          <div className="border border-[#DFCFAF] rounded-lg bg-[#FFFDF7] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFCFAF] pb-3">
              <h3 className="text-sm font-bold text-[#0B53A6]">
                2. የመታወቂያ ካርድ ቅንብሮች (CR80 · 85.6 × 54 ሚሜ)
              </h3>
              <span className="text-xs font-mono tabular-nums text-[#8B1E1E] font-semibold">
                የተመረጡ ካርዶች፡ {selectedStudents.length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                  የትምህርት ዘመን / የሚያገለግልበት ዓመት
                </label>
                <input
                  type="text"
                  value={academicYearLabel}
                  onChange={(e) => setAcademicYearLabel(e.target.value)}
                  placeholder="ለምሳሌ፡ 2019 ዓ.ም."
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-bold text-[#4A3E31] mb-1">
                  የህትመት አቀማመጥ (Card Layout)
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#FBF4E2] border border-[#DFCFAF] rounded-md">
                  <button
                    type="button"
                    onClick={() => setCardSidesMode('front_and_back')}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                      cardSidesMode === 'front_and_back'
                        ? 'bg-[#0B53A6] text-white'
                        : 'text-[#3D3329] hover:bg-[#F3E7C9]'
                    }`}
                  >
                    ፊት እና ጀርባ
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardSidesMode('front_only')}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                      cardSidesMode === 'front_only'
                        ? 'bg-[#0B53A6] text-white'
                        : 'text-[#3D3329] hover:bg-[#F3E7C9]'
                    }`}
                  >
                    ፊት ብቻ (2-Up)
                  </button>
                </div>
              </div>
            </div>

            {selectedStudents.length > 0 && (
              <div className="pt-2 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A3E31]">
                <span>
                  {cardSidesMode === 'front_and_back'
                    ? 'በህትመት ጊዜ የፊት እና የጀርባ ገጾች ጎን ለጎን ተደርድረው በቀላሉ ተቆርጠው እንዲታጠፉ ይዘጋጃሉ።'
                    : 'በህትመት ጊዜ የመታወቂያ ካርዶቹ በA4 ወረቀት ላይ 2 በ2 ሆነው ለመቁረጥ ምቹ ሆነው ይዘጋጃሉ።'}
                </span>
              </div>
            )}
          </div>

          {selectedStudents.length === 0 && (
            <div className="border border-dashed border-[#D4C29E] rounded-lg bg-[#FBF4E2]/65 p-8 text-center space-y-2">
              <CreditCard className="w-9 h-9 text-[#0B53A6]/60 mx-auto" />
              <p className="text-sm font-bold text-[#1F1915]">
                ለህትመት የሚዘጋጁ ተማሪዎችን ከግራ በኩል ካለው ዝርዝር ይምረጡ
              </p>
              <p className="text-xs text-[#5C4E3D] max-w-md mx-auto leading-relaxed">
                አንድ ወይም ከዚያ በላይ ተማሪዎችን ሲመርጡ የእያንዳንዱ ተማሪ መታወቂያ ካርድ (ከትምህርት ቤቱ አርማ፣ ጉርድ ፎቶ እና QR ኮድ ጋር) እዚህ ለህትመት ዝግጁ ሆኖ ይታያል።
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Printable Preview & A4 Print Sheet */}
      {selectedStudents.length > 0 && (
        <div className="student-id-print-sheet space-y-5">
          {/* Print Sheet Header (visible only in print preview or print) */}
          <div className="hidden print:flex items-center justify-between border-b border-[#183A66] pb-2 mb-3 text-xs">
            <span className="font-bold text-[#183A66]">
              ❖ የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት — የተማሪ መታወቂያ ካርድ ህትመት ❖
            </span>
            <span className="font-mono tabular-nums text-[#4A3E31]">
              ዘመን፡ {academicYearLabel} · ብዛት፡ {selectedStudents.length}
            </span>
          </div>

          {cardSidesMode === 'front_and_back' ? (
            <div className="space-y-4">
              {selectedStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="student-id-pair-row border border-dashed border-[#C9973E]/70 rounded-lg p-3 bg-[#FBF4E2]/35 print:bg-white print:border-[#94a3b8] print:p-[3mm] print:rounded-none break-inside-avoid space-y-2.5"
                >
                  <div className="print:hidden flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#1F1915]">{stu.fullName}</span>
                      <span className="text-[#5C4E3D] font-mono tabular-nums">
                        · {stu.phone}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {onOpenDossier && (
                        <button
                          type="button"
                          onClick={() => onOpenDossier(stu)}
                          className="text-[11px] font-semibold text-[#0B53A6] hover:underline cursor-pointer"
                        >
                          ማኅደር እይ
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleStudentSelection(stu)}
                        className="p-1 text-[#8B1E1E] hover:bg-[#FDF2F2] rounded cursor-pointer"
                        title="ከዝርዝሩ አስወጣ"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-[5mm] print:grid print:grid-cols-2 print:gap-[5mm]">
                    <StudentIdCardFace
                      student={stu}
                      academicYear={academicYearLabel}
                      side="front"
                    />
                    <StudentIdCardFace
                      student={stu}
                      academicYear={academicYearLabel}
                      side="back"
                    />
                  </div>

                  {showQrPayloadInspector && (
                    <pre className="print:hidden text-[11px] font-mono bg-[#FFFDF7] border border-[#DFCFAF] rounded p-2.5 text-[#3D3329] overflow-x-auto">
                      {buildStudentQrPayload(stu, academicYearLabel)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-[5mm] print:grid print:grid-cols-2 print:gap-[6mm]">
              {selectedStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="border border-dashed border-[#C9973E]/70 rounded-lg p-2.5 bg-[#FBF4E2]/35 print:bg-white print:border-[#94a3b8] print:p-[2.5mm] print:rounded-none break-inside-avoid space-y-2"
                >
                  <div className="print:hidden flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1F1915] truncate max-w-[65mm]">
                      {stu.fullName}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleStudentSelection(stu)}
                      className="p-0.5 text-[#8B1E1E] hover:bg-[#FDF2F2] rounded cursor-pointer"
                      title="ከዝርዝሩ አስወጣ"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <StudentIdCardFace
                    student={stu}
                    academicYear={academicYearLabel}
                    side="front"
                  />

                  {showQrPayloadInspector && (
                    <pre className="print:hidden text-[10px] font-mono bg-[#FFFDF7] border border-[#DFCFAF] rounded p-2 text-[#3D3329] max-w-[85.6mm] overflow-x-auto">
                      {buildStudentQrPayload(stu, academicYearLabel)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
