import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Edit3,
  Package,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  PropertyItem,
  PropertyItemCategory,
  PropertyLoan,
  PropertyLoanStatus,
  StudentDirectoryEntry,
} from '../../types';
import {
  createPropertyItem,
  createPropertyLoan,
  deletePropertyItem,
  deletePropertyLoan,
  returnPropertyLoan,
  updatePropertyItem,
} from '../../services/firestoreService';

interface AdminPropertyLendingSectionProps {
  items: PropertyItem[];
  loans: PropertyLoan[];
  students: StudentDirectoryEntry[];
  staffUid: string;
  staffName: string;
  staffEmails: string[];
}

const ITEM_CATEGORY_LABELS: Record<PropertyItemCategory, string> = {
  spiritual_book: 'መንፈሳዊ መጽሐፍ (Library Book)',
  mezmur_instrument: 'የመዝሙር መሣሪያ (ከበሮ፣ በገና፣ ጸናጽል...)',
  liturgical_vestment: 'የልብሰ ተክህኖ / የመዘምራን ልብስ',
  electronics_media: 'የድምፅ እና የኤሌክትሮኒክስ ዕቃ',
  other: 'ሌላ ንብረት',
};

const LOAN_STATUS_LABELS: Record<PropertyLoanStatus, string> = {
  borrowed: 'በውሰት ላይ',
  returned: 'ተመልሷል',
  lost: 'የጠፋ / ያልተመለሰ',
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function generateCode(prefix: string): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ym = new Date().toISOString().slice(2, 7).replace('-', '');
  return `${prefix}-${ym}-${rand}`;
}

export const AdminPropertyLendingSection: React.FC<AdminPropertyLendingSectionProps> = ({
  items,
  loans,
  students,
  staffUid,
  staffName,
  staffEmails,
}) => {
  const [subTab, setSubTab] = useState<'loans' | 'catalog'>('loans');
  const [searchQuery, setSearchQuery] = useState('');
  const [loanStatusFilter, setLoanStatusFilter] = useState<'all' | 'overdue' | PropertyLoanStatus>(
    'all'
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | PropertyItemCategory>('all');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Catalog form state
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemCode, setItemCode] = useState(() => generateCode('ITM'));
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState<PropertyItemCategory>('spiritual_book');
  const [totalQty, setTotalQty] = useState<number>(1);
  const [availableQty, setAvailableQty] = useState<number>(1);
  const [itemLocation, setItemLocation] = useState('');
  const [itemNotes, setItemNotes] = useState('');
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);

  // Loan form state
  const [showLoanForm, setShowLoanForm] = useState(false);
  const [selectedCatalogItemId, setSelectedCatalogItemId] = useState('');
  const [loanItemName, setLoanItemName] = useState('');
  const [loanCategory, setLoanCategory] = useState<PropertyItemCategory>('spiritual_book');
  const [loanQty, setLoanQty] = useState<number>(1);
  const [selectedStudentUid, setSelectedStudentUid] = useState('');
  const [borrowerName, setBorrowerName] = useState('');
  const [borrowerPhone, setBorrowerPhone] = useState('');
  const [borrowDate, setBorrowDate] = useState(() => todayIso());
  const [dueDate, setDueDate] = useState(() => addDaysIso(14));
  const [loanNotes, setLoanNotes] = useState('');

  // Return modal/inline state
  const [returningLoanId, setReturningLoanId] = useState<string | null>(null);
  const [returnStatus, setReturnStatus] = useState<'returned' | 'lost'>('returned');
  const [returnDate, setReturnDate] = useState(() => todayIso());
  const [returnCondition, setReturnCondition] = useState('በጥሩ ሁኔታ ተመልሷል');
  const [confirmDeleteLoanId, setConfirmDeleteLoanId] = useState<string | null>(null);

  const today = todayIso();

  const approvedStudents = useMemo(
    () =>
      [...students]
        .filter((s) => s.status === 'approved')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [students]
  );

  const summary = useMemo(() => {
    const totalCopies = items.reduce((acc, i) => acc + i.totalQuantity, 0);
    const availableCopies = items.reduce((acc, i) => acc + i.availableQuantity, 0);
    const activeLoans = loans.filter((l) => l.status === 'borrowed');
    const overdueLoans = activeLoans.filter((l) => l.dueDate < today);
    return {
      itemCount: items.length,
      totalCopies,
      availableCopies,
      activeCount: activeLoans.length,
      overdueCount: overdueLoans.length,
    };
  }, [items, loans, today]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        const hay = `${item.itemCode} ${item.name} ${item.location} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, categoryFilter, searchQuery]);

  const filteredLoans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return loans.filter((loan) => {
      if (categoryFilter !== 'all' && loan.category !== categoryFilter) return false;
      if (loanStatusFilter === 'overdue') {
        if (!(loan.status === 'borrowed' && loan.dueDate < today)) return false;
      } else if (loanStatusFilter !== 'all' && loan.status !== loanStatusFilter) {
        return false;
      }
      if (q) {
        const hay = `${loan.loanCode} ${loan.itemName} ${loan.borrowerName} ${loan.borrowerPhone} ${loan.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [loans, categoryFilter, loanStatusFilter, searchQuery, today]);

  const resetItemForm = () => {
    setEditingItemId(null);
    setItemCode(generateCode('ITM'));
    setItemName('');
    setItemCategory('spiritual_book');
    setTotalQty(1);
    setAvailableQty(1);
    setItemLocation('');
    setItemNotes('');
  };

  const handleEditItem = (item: PropertyItem) => {
    setEditingItemId(item.id);
    setItemCode(item.itemCode);
    setItemName(item.name);
    setItemCategory(item.category);
    setTotalQty(item.totalQuantity);
    setAvailableQty(item.availableQuantity);
    setItemLocation(item.location || '');
    setItemNotes(item.notes || '');
    setShowItemForm(true);
    setFeedback(null);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      if (editingItemId) {
        await updatePropertyItem(editingItemId, staffUid, {
          itemCode,
          name: itemName,
          category: itemCategory,
          totalQuantity: totalQty,
          availableQuantity: Math.min(totalQty, availableQty),
          location: itemLocation,
          notes: itemNotes,
        });
        setFeedback({ kind: 'ok', text: 'የንብረት / የመጽሐፍ መረጃው ተስተካክሏል።' });
      } else {
        await createPropertyItem(staffUid, {
          itemCode,
          name: itemName,
          category: itemCategory,
          totalQuantity: totalQty,
          availableQuantity: totalQty,
          location: itemLocation,
          notes: itemNotes,
        });
        setFeedback({ kind: 'ok', text: 'አዲስ መጽሐፍ / ንብረት በመዝገብ ውስጥ ተጨምሯል።' });
      }
      resetItemForm();
      setShowItemForm(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'ንብረቱን ማስቀመጥ አልተቻለም።',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    setFeedback(null);
    setBusy(true);
    try {
      await deletePropertyItem(id);
      setConfirmDeleteItemId(null);
      setFeedback({ kind: 'ok', text: 'ንብረቱ ከዝርዝር ተሰርዟል።' });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'ንብረቱን መሰረዝ አልተቻለም።',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSelectCatalogItem = (id: string) => {
    setSelectedCatalogItemId(id);
    const found = items.find((i) => i.id === id);
    if (found) {
      setLoanItemName(found.name);
      setLoanCategory(found.category);
    }
  };

  const handleSelectStudent = (uid: string) => {
    setSelectedStudentUid(uid);
    const found = approvedStudents.find((s) => (s.studentUid || s.id) === uid);
    if (found) {
      setBorrowerName(found.fullName);
    }
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      await createPropertyLoan(staffUid, {
        loanCode: generateCode('LOAN'),
        itemId: selectedCatalogItemId,
        itemName: loanItemName,
        category: loanCategory,
        quantity: loanQty,
        borrowerName,
        borrowerPhone,
        borrowerUid: selectedStudentUid,
        borrowDate,
        dueDate,
        notes: loanNotes,
        recordedByName: staffName,
        staffEmails,
      });
      setSelectedCatalogItemId('');
      setLoanItemName('');
      setLoanQty(1);
      setSelectedStudentUid('');
      setBorrowerName('');
      setBorrowerPhone('');
      setLoanNotes('');
      setShowLoanForm(false);
      setFeedback({ kind: 'ok', text: 'የውሰት መዝገብ በትክክል ተመዝግቧል።' });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'የውሰት መዝገቡን ማስቀመጥ አልተቻለም።',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReturn = async (loan: PropertyLoan) => {
    setFeedback(null);
    setBusy(true);
    try {
      await returnPropertyLoan(loan, staffUid, staffName, staffEmails, {
        status: returnStatus,
        returnDate,
        returnCondition,
      });
      setReturningLoanId(null);
      setFeedback({
        kind: 'ok',
        text:
          returnStatus === 'returned'
            ? `የ${loan.itemName} መመለስ ተረጋግጧል።`
            : `የ${loan.itemName} ሁኔታ እንደጠፋ ተመዝግቧል።`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'የመመለስ ሁኔታውን ማስቀመጥ አልተቻለም።',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLoan = async (loan: PropertyLoan) => {
    setFeedback(null);
    setBusy(true);
    try {
      await deletePropertyLoan(loan, staffUid);
      setConfirmDeleteLoanId(null);
      setFeedback({ kind: 'ok', text: 'የውሰት መዝገቡ ተሰርዟል።' });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'የውሰት መዝገቡን መሰረዝ አልተቻለም።',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-[#DFCFAF]">
          <div className="text-[11px] font-semibold text-[#6E5D48]">የተመዘገቡ ንብረቶች / መጻሕፍት</div>
          <div className="text-xl font-bold text-[#143A6B] font-mono tabular-nums mt-0.5">
            {summary.itemCount} ዓይነት
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-[#DFCFAF]">
          <div className="text-[11px] font-semibold text-[#6E5D48]">በመጋዘን ያሉ ቀሪ ብዛት</div>
          <div className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-0.5">
            {summary.availableCopies} / {summary.totalCopies}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-[#DFCFAF]">
          <div className="text-[11px] font-semibold text-[#6E5D48]">አሁን በውሰት ላይ ያሉ</div>
          <div className="text-xl font-bold text-[#143A6B] font-mono tabular-nums mt-0.5">
            {summary.activeCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#FDF2F2] border border-[#8B1E1E]/30">
          <div className="text-[11px] font-semibold text-[#8B1E1E]">ጊዜያቸው ያለፈባቸው (Overdue)</div>
          <div className="text-xl font-bold text-[#8B1E1E] font-mono tabular-nums mt-0.5">
            {summary.overdueCount}
          </div>
        </div>
      </div>

      {/* Sub-navigation + Actions */}
      <div className="bg-white border border-[#DFCFAF] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EDE2CB]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('loans')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                subTab === 'loans'
                  ? 'bg-[#143A6B] text-white'
                  : 'bg-[#FAF7F0] text-[#4A3E31] border border-[#DFCFAF]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              የውሰት እና መመለሻ መዝገብ ({loans.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('catalog')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                subTab === 'catalog'
                  ? 'bg-[#143A6B] text-white'
                  : 'bg-[#FAF7F0] text-[#4A3E31] border border-[#DFCFAF]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              የቤተ-መጻሕፍት እና የንብረት ዝርዝር ({items.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {subTab === 'loans' ? (
              <button
                type="button"
                onClick={() => setShowLoanForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B1E1E] text-white text-xs font-bold hover:bg-[#6E1616] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {showLoanForm ? 'ቅጹን ዝጋ' : 'አዲስ ውሰት መዝግብ'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (showItemForm) {
                    resetItemForm();
                    setShowItemForm(false);
                  } else {
                    setShowItemForm(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#143A6B] text-white text-xs font-bold hover:bg-[#0F2C52] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {showItemForm ? 'ቅጹን ዝጋ' : 'አዲስ መጽሐፍ / ንብረት ጨምር'}
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold border ${
              feedback.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-[#8B1E1E]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Create Loan Form */}
        {subTab === 'loans' && showLoanForm && (
          <form
            onSubmit={handleCreateLoan}
            className="p-4 rounded-xl bg-[#FAF7F0] border border-[#DFCFAF] space-y-3"
          >
            <div className="text-xs font-bold text-[#8B1E1E]">
              አዲስ የመጽሐፍ ወይም የንብረት ውሰት መመዝገቢያ
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  ከንብረት ዝርዝር ይምረጡ (አማራጭ)
                </label>
                <select
                  value={selectedCatalogItemId}
                  onChange={(e) => handleSelectCatalogItem(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                >
                  <option value="">-- በእጅ ለመጻፍ ወይም ከዝርዝር ይምረጡ --</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id} disabled={item.availableQuantity <= 0}>
                      {item.name} ({item.itemCode}) · ቀሪ፡ {item.availableQuantity}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  የተዋሰው መጽሐፍ / ንብረት ስም
                </label>
                <input
                  type="text"
                  value={loanItemName}
                  onChange={(e) => setLoanItemName(e.target.value)}
                  required
                  maxLength={160}
                  placeholder="ምሳሌ፡ መጽሐፈ ቅዳሴ / ከበሮ"
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  ምድብ እና ብዛት
                </label>
                <div className="flex gap-2">
                  <select
                    value={loanCategory}
                    onChange={(e) => setLoanCategory(e.target.value as PropertyItemCategory)}
                    className="flex-1 px-2.5 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                  >
                    {Object.entries(ITEM_CATEGORY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={loanQty}
                    onChange={(e) => setLoanQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 px-2.5 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  ከተማሪዎች መዝገብ ምረጥ (አማራጭ)
                </label>
                <select
                  value={selectedStudentUid}
                  onChange={(e) => handleSelectStudent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                >
                  <option value="">-- ተማሪ / ሌላ ሰው --</option>
                  {approvedStudents.map((s) => (
                    <option key={s.studentUid || s.id} value={s.studentUid || s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  የተዋሽው ሙሉ ስም
                </label>
                <input
                  type="text"
                  value={borrowerName}
                  onChange={(e) => setBorrowerName(e.target.value)}
                  required
                  maxLength={120}
                  placeholder="ሙሉ ስም..."
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  ስልክ ቁጥር
                </label>
                <input
                  type="text"
                  value={borrowerPhone}
                  onChange={(e) => setBorrowerPhone(e.target.value)}
                  maxLength={24}
                  placeholder="09..."
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                    የውሰት ቀን
                  </label>
                  <input
                    type="date"
                    value={borrowDate}
                    onChange={(e) => setBorrowDate(e.target.value)}
                    required
                    className="w-full px-2 py-2 rounded-lg border border-[#DFCFAF] bg-white text-[11px] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                    መመለሻ ቀን
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    required
                    className="w-full px-2 py-2 rounded-lg border border-[#DFCFAF] bg-white text-[11px] font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <input
                type="text"
                value={loanNotes}
                onChange={(e) => setLoanNotes(e.target.value)}
                maxLength={300}
                placeholder="ማስታወሻ (አማራጭ)..."
                className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLoanForm(false)}
                className="px-3.5 py-2 rounded-lg border border-[#DFCFAF] text-xs font-bold cursor-pointer"
              >
                ተው
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#8B1E1E] text-white text-xs font-bold hover:bg-[#6E1616] disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'በመመዝገብ ላይ...' : 'ውሰት አጽድቅና መዝግብ'}
              </button>
            </div>
          </form>
        )}

        {/* Create/Edit Property Item Form */}
        {subTab === 'catalog' && showItemForm && (
          <form
            onSubmit={handleSaveItem}
            className="p-4 rounded-xl bg-[#FAF7F0] border border-[#DFCFAF] space-y-3"
          >
            <div className="text-xs font-bold text-[#143A6B]">
              {editingItemId ? 'የንብረት መረጃ ማስተካከያ' : 'አዲስ መጽሐፍ / ንብረት መመዝገቢያ'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  መለያ ኮድ
                </label>
                <input
                  type="text"
                  value={itemCode}
                  onChange={(e) => setItemCode(e.target.value)}
                  disabled={Boolean(editingItemId)}
                  required
                  maxLength={40}
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs font-mono disabled:bg-gray-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  የመጽሐፉ / የንብረቱ ስም
                </label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  required
                  maxLength={160}
                  placeholder="ምሳሌ፡ ፍካሬ ኢየሱስ / ከበሮ / መቋሚያ..."
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  ምድብ
                </label>
                <select
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value as PropertyItemCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                >
                  {Object.entries(ITEM_CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  ጠቅላላ ብዛት
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={totalQty}
                  onChange={(e) => {
                    const next = Math.max(1, Number(e.target.value) || 1);
                    setTotalQty(next);
                    if (!editingItemId) setAvailableQty(next);
                  }}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs font-mono"
                />
              </div>
              {editingItemId && (
                <div>
                  <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                    በመጋዘን ያለ ቀሪ ብዛት
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={totalQty}
                    value={availableQty}
                    onChange={(e) => setAvailableQty(Math.max(0, Number(e.target.value) || 0))}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs font-mono"
                  />
                </div>
              )}
              <div>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  መደርደሪያ / መጋዘን ቦታ
                </label>
                <input
                  type="text"
                  value={itemLocation}
                  onChange={(e) => setItemLocation(e.target.value)}
                  maxLength={120}
                  placeholder="ምሳሌ፡ ቤተ-መጻሕፍት መደርደሪያ B"
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                />
              </div>
              <div className={editingItemId ? '' : 'sm:col-span-2'}>
                <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                  ማስታወሻ / ሁኔታ
                </label>
                <input
                  type="text"
                  value={itemNotes}
                  onChange={(e) => setItemNotes(e.target.value)}
                  maxLength={300}
                  className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  resetItemForm();
                  setShowItemForm(false);
                }}
                className="px-3.5 py-2 rounded-lg border border-[#DFCFAF] text-xs font-bold cursor-pointer"
              >
                ተው
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#143A6B] text-white text-xs font-bold hover:bg-[#0F2C52] disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'በማስቀመጥ ላይ...' : editingItemId ? 'አስተካክል' : 'ንብረት መዝግብ'}
              </button>
            </div>
          </form>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {subTab === 'loans' && (
              <select
                value={loanStatusFilter}
                onChange={(e) =>
                  setLoanStatusFilter(e.target.value as 'all' | 'overdue' | PropertyLoanStatus)
                }
                className="px-3 py-1.5 rounded-lg border border-[#DFCFAF] bg-[#FAF7F0] text-xs font-bold text-[#143A6B]"
              >
                <option value="all">ሁሉም ሁኔታዎች</option>
                <option value="borrowed">በውሰት ላይ</option>
                <option value="overdue">ጊዜያቸው ያለፈባቸው</option>
                <option value="returned">ተመልሰዋል</option>
                <option value="lost">የጠፉ</option>
              </select>
            )}

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | PropertyItemCategory)}
              className="px-3 py-1.5 rounded-lg border border-[#DFCFAF] bg-[#FAF7F0] text-xs font-bold text-[#143A6B]"
            >
              <option value="all">ሁሉም ምድቦች</option>
              {Object.entries(ITEM_CATEGORY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6E5D48] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="በስም፣ በኮድ ወይም በተዋሽ ፈልግ..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-[#DFCFAF] bg-white text-xs w-48 sm:w-56"
            />
          </div>
        </div>

        {/* Content List */}
        {subTab === 'loans' ? (
          filteredLoans.length === 0 ? (
            <div className="py-8 text-center text-xs sm:text-sm text-[#6E5D48]">
              ምንም የውሰት መዝገብ አልተገኘም።
            </div>
          ) : (
            <div className="divide-y divide-[#EDE2CB]">
              {filteredLoans.map((loan) => {
                const isOverdue = loan.status === 'borrowed' && loan.dueDate < today;
                const isReturning = returningLoanId === loan.id;
                return (
                  <div key={loan.id} className="py-3.5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5D48]">
                          <span className="font-mono font-bold text-[#143A6B]">
                            {loan.loanCode}
                          </span>
                          <span>·</span>
                          <span>{ITEM_CATEGORY_LABELS[loan.category] || loan.category}</span>
                          <span>·</span>
                          <span className="font-mono font-bold">ብዛት፡ {loan.quantity}</span>
                        </div>
                        <div className="text-sm font-bold text-[#1F1915]">
                          {loan.itemName} —{' '}
                          <span className="text-[#143A6B]">{loan.borrowerName}</span>
                          {loan.borrowerPhone && (
                            <span className="text-xs font-mono text-[#6E5D48] ml-1.5">
                              ({loan.borrowerPhone})
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5D48] font-mono tabular-nums">
                          <span>የተወሰደበት፡ {loan.borrowDate}</span>
                          <span>·</span>
                          <span className={isOverdue ? 'text-[#8B1E1E] font-bold' : ''}>
                            መመለሻ ቀን፡ {loan.dueDate}
                          </span>
                          {loan.returnDate && (
                            <>
                              <span>·</span>
                              <span className="text-emerald-700 font-bold">
                                የተመለሰበት፡ {loan.returnDate}
                              </span>
                            </>
                          )}
                        </div>
                        {loan.returnCondition && (
                          <div className="text-xs text-[#4A3E31]">
                            የመመለስ ሁኔታ፡ {loan.returnCondition}
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 flex flex-wrap items-center gap-2">
                        {isOverdue ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8B1E1E]">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            ጊዜው አልፏል
                          </span>
                        ) : loan.status === 'returned' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {LOAN_STATUS_LABELS.returned}
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-[#143A6B]">
                            {LOAN_STATUS_LABELS[loan.status]}
                          </span>
                        )}

                        {loan.status === 'borrowed' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReturningLoanId(isReturning ? null : loan.id);
                              setReturnStatus('returned');
                              setReturnDate(todayIso());
                              setReturnCondition('በጥሩ ሁኔታ ተመልሷል');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 cursor-pointer"
                          >
                            መመለስ መዝግብ
                          </button>
                        )}

                        {confirmDeleteLoanId === loan.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteLoan(loan)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#8B1E1E] text-white text-xs font-bold cursor-pointer"
                            >
                              አረጋግጥ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLoanId(null)}
                              className="px-2.5 py-1.5 rounded-lg border border-[#DFCFAF] text-xs font-semibold cursor-pointer"
                            >
                              ተው
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLoanId(loan.id)}
                            aria-label="ሰርዝ"
                            className="p-1.5 rounded-lg border border-[#DFCFAF] text-[#8B1E1E] hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isReturning && (
                      <div className="p-3 rounded-xl bg-[#FAF7F0] border border-[#DFCFAF] flex flex-col sm:flex-row sm:items-center gap-2">
                        <select
                          value={returnStatus}
                          onChange={(e) => setReturnStatus(e.target.value as 'returned' | 'lost')}
                          className="px-2.5 py-1.5 rounded-lg border border-[#DFCFAF] bg-white text-xs font-bold"
                        >
                          <option value="returned">ተመልሷል (Returned)</option>
                          <option value="lost">ጠፍቷል (Lost)</option>
                        </select>
                        <input
                          type="date"
                          value={returnDate}
                          onChange={(e) => setReturnDate(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#DFCFAF] bg-white text-xs font-mono"
                        />
                        <input
                          type="text"
                          value={returnCondition}
                          onChange={(e) => setReturnCondition(e.target.value)}
                          placeholder="የመመለስ ሁኔታ ማስታወሻ..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#DFCFAF] bg-white text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleConfirmReturn(loan)}
                          className="px-3 py-1.5 rounded-lg bg-[#143A6B] text-white text-xs font-bold cursor-pointer"
                        >
                          አረጋግጥ
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : filteredItems.length === 0 ? (
          <div className="py-8 text-center text-xs sm:text-sm text-[#6E5D48]">
            በንብረት ዝርዝር ውስጥ የተመዘገበ መጽሐፍ ወይም ዕቃ የለም።
          </div>
        ) : (
          <div className="divide-y divide-[#EDE2CB]">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5D48]">
                    <span className="font-mono font-bold text-[#143A6B]">{item.itemCode}</span>
                    <span>·</span>
                    <span>{ITEM_CATEGORY_LABELS[item.category] || item.category}</span>
                    {item.location && (
                      <>
                        <span>·</span>
                        <span>ቦታ፡ {item.location}</span>
                      </>
                    )}
                  </div>
                  <div className="text-sm font-bold text-[#1F1915] flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#8B1E1E]" />
                    {item.name}
                  </div>
                  {item.notes && <div className="text-xs text-[#6E5D48]">{item.notes}</div>}
                </div>

                <div className="shrink-0 flex items-center gap-3">
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xs font-bold text-emerald-700">
                      ቀሪ፡ {item.availableQuantity} / {item.totalQuantity}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleEditItem(item)}
                    aria-label="አስተካክል"
                    className="p-2 rounded-lg border border-[#DFCFAF] text-[#143A6B] hover:bg-[#FAF7F0] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {confirmDeleteItemId === item.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteItem(item.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#8B1E1E] text-white text-xs font-bold cursor-pointer"
                      >
                        አረጋግጥ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteItemId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#DFCFAF] text-xs font-semibold cursor-pointer"
                      >
                        ተው
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteItemId(item.id)}
                      aria-label="ሰርዝ"
                      className="p-2 rounded-lg border border-[#DFCFAF] text-[#8B1E1E] hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
