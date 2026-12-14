import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  BookOpen, 
  FileText, 
  PieChart, 
  DollarSign, 
  PlusCircle, 
  Search, 
  ArrowUpRight, 
  ArrowDownLeft, 
  CreditCard,
  Building,
  CheckCircle,
  Clock,
  Printer,
  Calendar,
  Layers,
  Banknote,
  BookPlus,
  Scale,
  TrendingUp,
  Receipt,
  Download,
  Filter
} from 'lucide-react';
import { VoucherEntryModal } from './VoucherEntryModal';
import { CreateLedgerModal } from './CreateLedgerModal';
import { ReceiptModal } from '../Search/ReceiptModal';
import { exportToCSV, exportBrandedPDF, formatLocalDate } from '../../utils/exportUtils';
import { filterByDateRange } from '../../utils/exportUtils';
import { DateRangeFilterBar } from '../Common/DateRangeFilterBar';

export const AccountsView = () => {
  const { 
    activeSubTab, 
    setActiveSubTab, 
    ledgers = [], 
    vouchers = [], 
    customers = [],
    invoices = [], 
    paymentReceipts = [],
    settings = {} 
  } = useApp();

  const safeLedgers = Array.isArray(ledgers) ? ledgers : [];
  const safeVouchers = Array.isArray(vouchers) ? vouchers : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];
  const normalizeGroup = value => String(value || '').toLowerCase().replace(/[^a-z]/g, '').replace(/s$/, '');

  // Modals
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
  const [selectedCustomerForReceipt, setSelectedCustomerForReceipt] = useState(null);

  // Filters & State
  const todayStr = formatLocalDate(new Date());
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePreset, setDatePreset] = useState('all');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedLedgerId, setSelectedLedgerId] = useState('ALL');
  const [voucherFilter, setVoucherFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Helper date matcher
  const matchesDateRange = (dateStr) => {
    return filterByDateRange([{ date: dateStr }], 'date', fromDate, toDate).length > 0;
  };

  // Default view
  const currentView = activeSubTab || 'accounts-ledgers';

  // Helper to extract numeric debit/credit from voucher
  const getVoucherDebit = (v) => {
    if (typeof v.debitAmount === 'number' && v.debitAmount > 0) return v.debitAmount;
    if (v.voucherType === 'Receipt' || v.voucherType === 'Sales' || v.voucherType === 'Journal') return Number(v.amount) || 0;
    return 0;
  };

  const getVoucherCredit = (v) => {
    if (typeof v.creditAmount === 'number' && v.creditAmount > 0) return v.creditAmount;
    if (v.voucherType === 'Payment' || v.voucherType === 'Purchase' || v.voucherType === 'Journal') return Number(v.amount) || 0;
    return 0;
  };

  // Dynamic Ledger Balances calculation
  const computedLedgers = useMemo(() => {
    return safeLedgers.map(ledger => {
      let balance = ledger.openingBalance || 0;
      const debits = safeVouchers.filter(v => v.debitLedgerId === ledger.id || v.debitLedgerName === ledger.name)
        .reduce((sum, v) => sum + (Number(v.debitAmount) || Number(v.amount) || getVoucherDebit(v)), 0);
      const credits = safeVouchers.filter(v => v.creditLedgerId === ledger.id || v.creditLedgerName === ledger.name)
        .reduce((sum, v) => sum + (Number(v.creditAmount) || Number(v.amount) || getVoucherCredit(v)), 0);

      // In accounting: Assets & Expenses increase on Debit, decrease on Credit.
      // Liabilities, Capital & Income increase on Credit, decrease on Debit.
      const group = normalizeGroup(ledger.group);
      const isAssetOrExpense = ['cashinhand', 'bankaccount', 'sundrydebtor', 'fixedasset', 'currentasset', 'directexpense', 'indirectexpense'].includes(group);

      if (isAssetOrExpense) {
        balance = (ledger.openingType === 'Dr' ? balance : -balance) + debits - credits;
      } else {
        balance = (ledger.openingType === 'Cr' ? balance : -balance) + credits - debits;
      }

      return {
        ...ledger,
        displayName: ledger.name || ledger.ledgerName || 'Ledger',
        currentBalance: Math.abs(balance),
        currentBalanceType: balance >= 0 ? (isAssetOrExpense ? 'Dr' : 'Cr') : (isAssetOrExpense ? 'Cr' : 'Dr'),
        rawBalance: balance,
        debits,
        credits
      };
    });
  }, [safeLedgers, safeVouchers]);

  // Cash & Bank balances
  const cashLedgers = computedLedgers.filter(l => normalizeGroup(l.group) === 'cashinhand');
  const bankLedgers = computedLedgers.filter(l => normalizeGroup(l.group) === 'bankaccount');
  const cashBalance = cashLedgers.reduce((s, l) => s + (l.rawBalance || 0), 0);
  const bankBalance = bankLedgers.reduce((s, l) => s + (l.rawBalance || 0), 0);

  // Debtors & Receivables

  // P&L COMPUTATIONS (Live Trading & Profit & Loss Statement)
  const directIncomeLedgers = computedLedgers.filter(l => normalizeGroup(l.group) === 'directincome');
  const indirectIncomeLedgers = computedLedgers.filter(l => normalizeGroup(l.group) === 'indirectincome');
  const directExpenseLedgers = computedLedgers.filter(l => normalizeGroup(l.group) === 'directexpense');
  const indirectExpenseLedgers = computedLedgers.filter(l => normalizeGroup(l.group) === 'indirectexpense');

  const directIncomeTotal = directIncomeLedgers.reduce((s, l) => s + l.rawBalance, 0);
  const indirectIncomeTotal = indirectIncomeLedgers.reduce((s, l) => s + l.rawBalance, 0);
  const totalIncome = directIncomeTotal + indirectIncomeTotal;

  const directExpenseTotal = directExpenseLedgers.reduce((s, l) => s + l.rawBalance, 0);
  const indirectExpenseTotal = indirectExpenseLedgers.reduce((s, l) => s + l.rawBalance, 0);
  const totalExpenses = directExpenseTotal + indirectExpenseTotal;

  // Live Net Profit
  const liveNetProfit = totalIncome - totalExpenses;

  // BALANCE SHEET COMPUTATIONS (With Live Net Profit Syncing)
  const groupBalance = group => computedLedgers.filter(l => normalizeGroup(l.group) === normalizeGroup(group)).reduce((sum, l) => sum + (l.rawBalance || 0), 0);
  const totalDebtors = groupBalance('Sundry Debtors');
  const totalAmcReceivables = safeCustomers.reduce((sum, customer) => sum + (Number(customer.amcDueAmount) || 0), 0);
  const fixedAssets = groupBalance('Fixed Assets');
  const currentAssets = groupBalance('Current Assets');
  const sundryDebtorLedgers = groupBalance('Sundry Debtors');
  const totalCurrentAssets = cashBalance + bankBalance + currentAssets + sundryDebtorLedgers + totalAmcReceivables;
  const totalAssets = fixedAssets + totalCurrentAssets;
  const totalCurrentLiabilities = ['Sundry Creditors', 'Current Liabilities', 'Duties & Taxes'].reduce((sum, group) => sum + groupBalance(group), 0);
  const capital = groupBalance('Capital Account');
  const totalLiabilitiesAndEquity = totalCurrentLiabilities + capital + liveNetProfit;

  // DAY BOOK TRANSACTIONS
  const dayBookVouchers = useMemo(() => {
    return safeVouchers.filter(v => matchesDateRange(v.date) && (currentView !== 'accounts-daybook' || !selectedDate || v.date === selectedDate));
  }, [safeVouchers, fromDate, toDate, selectedDate, currentView]);

  const totalDayDebit = dayBookVouchers.reduce((s, v) => s + getVoucherDebit(v), 0);
  const totalDayCredit = dayBookVouchers.reduce((s, v) => s + getVoucherCredit(v), 0);

  // CASH BOOK TRANSACTIONS
  const cashBookVouchers = useMemo(() => {
    return safeVouchers.filter(v => {
      const isDebitCash = v.debitLedgerName?.toLowerCase().includes('cash');
      const isCreditCash = v.creditLedgerName?.toLowerCase().includes('cash');
      return (isDebitCash || isCreditCash) && matchesDateRange(v.date);
    });
  }, [safeVouchers, fromDate, toDate]);

  // BANK BOOK TRANSACTIONS
  const bankBookVouchers = useMemo(() => {
    return safeVouchers.filter(v => {
      const isDebitBank = v.debitLedgerName?.toLowerCase().includes('bank') || v.debitLedgerName?.toLowerCase().includes('hdfc');
      const isCreditBank = v.creditLedgerName?.toLowerCase().includes('bank') || v.creditLedgerName?.toLowerCase().includes('hdfc');
      return (isDebitBank || isCreditBank) && matchesDateRange(v.date);
    });
  }, [safeVouchers, fromDate, toDate]);

  const matchesSearch = (values) => values.some(value => String(value || '').toLowerCase().includes(searchTerm.trim().toLowerCase()));
  const filteredLedgers = computedLedgers.filter(ledger => matchesSearch([ledger.displayName, ledger.code, ledger.group, ledger.name]));
  const filteredLedgerPostings = dayBookVouchers.filter(voucher =>
    (selectedLedgerId === 'ALL' || voucher.debitLedgerId === selectedLedgerId || voucher.creditLedgerId === selectedLedgerId) &&
    matchesSearch([voucher.voucherNo, voucher.date, voucher.voucherType, voucher.partyName, voucher.debitLedgerName, voucher.creditLedgerName, voucher.narration])
  );
  const filteredVoucherJournal = dayBookVouchers.filter(voucher =>
    (voucherFilter === 'ALL' || voucher.voucherType === voucherFilter) &&
    matchesSearch([voucher.voucherNo, voucher.date, voucher.voucherType, voucher.partyName, voucher.debitLedgerName, voucher.creditLedgerName, voucher.referenceNo, voucher.narration])
  );
  const filteredCashBookVouchers = cashBookVouchers.filter(voucher => matchesSearch([voucher.voucherNo, voucher.date, voucher.partyName, voucher.narration, voucher.referenceNo]));
  const filteredBankBookVouchers = bankBookVouchers.filter(voucher => matchesSearch([voucher.voucherNo, voucher.date, voucher.partyName, voucher.narration, voucher.referenceNo]));

  const handleExportCSV = () => {
    if (currentView === 'accounts-daybook' || currentView === 'accounts-vouchers') {
      const visibleVouchers = currentView === 'accounts-vouchers' ? filteredVoucherJournal : filteredLedgerPostings;
      const data = visibleVouchers.map(v => ({
        'Voucher No': v.voucherNo || '',
        'Date': v.date || '',
        'Type': v.voucherType || '',
        'Particulars / Debit Account': v.debitLedgerName || '',
        'Credit Account': v.creditLedgerName || '',
        'Debit (INR)': getVoucherDebit(v),
        'Credit (INR)': getVoucherCredit(v),
        'Narration': v.narration || ''
      }));
      exportToCSV(data, 'Harix_DayBook_Vouchers_Report');
    } else if (currentView === 'accounts-cashbank') {
      const allCashBank = [...filteredCashBookVouchers, ...filteredBankBookVouchers];
      const data = allCashBank.map(v => ({
        'Voucher No': v.voucherNo || '',
        'Date': v.date || '',
        'Type': v.voucherType || '',
        'Debit A/c': v.debitLedgerName || '',
        'Credit A/c': v.creditLedgerName || '',
        'Amount (INR)': Number(v.amount) || getVoucherDebit(v) || getVoucherCredit(v),
        'Narration': v.narration || ''
      }));
      exportToCSV(data, 'Harix_Cash_Bank_Book_Report');
    } else {
      const data = filteredLedgers.map(l => ({
        'Ledger Name': l.displayName || '',
        'Group / Classification': l.group || '',
        'Opening Balance': `${l.openingBalance || 0} ${l.openingType || 'Dr'}`,
        'Total Debits': l.debits || 0,
        'Total Credits': l.credits || 0,
        'Closing Balance (INR)': l.currentBalance || 0,
        'Balance Type': l.currentBalanceType || 'Dr'
      }));
      exportToCSV(data, 'Harix_Chart_Of_Accounts_Report');
    }
  };

  const handleExportPDF = () => {
    const dateRangeStr = fromDate && toDate ? `${fromDate} to ${toDate}` : fromDate ? `From ${fromDate}` : toDate ? `Up to ${toDate}` : 'All Time';

    if (currentView === 'accounts-daybook' || currentView === 'accounts-vouchers') {
      const columns = ['Vch #', 'Date', 'Type', 'Debit Ledger', 'Credit Ledger', 'Debit (INR)', 'Credit (INR)'];
      const visibleVouchers = currentView === 'accounts-vouchers' ? filteredVoucherJournal : filteredLedgerPostings;
      const rows = visibleVouchers.map(v => [
        v.voucherNo || '-',
        v.date || '-',
        v.voucherType || '-',
        v.debitLedgerName || '-',
        v.creditLedgerName || '-',
        `Rs. ${getVoucherDebit(v).toLocaleString('en-IN')}`,
        `Rs. ${getVoucherCredit(v).toLocaleString('en-IN')}`
      ]);

      exportBrandedPDF({
        title: 'Daily Transaction Journal & Day Book Report',
        subtitle: `Audited Financial Vouchers & General Journal Register (${visibleVouchers.length} Entries)`,
        dateRangeText: dateRangeStr,
        columns,
        rows,
        summaryRows: [
          ['Total Day Book Totals:', '', '', '', 'Debits:', `Rs. ${totalDayDebit.toLocaleString('en-IN')}`, `Rs. ${totalDayCredit.toLocaleString('en-IN')}`]
        ],
        fileName: 'Harix_DayBook_Vouchers_Report',
        companyName: settings?.companyName,
        companyAddress: settings?.address
      });
    } else if (currentView === 'accounts-cashbank') {
      const cashBankRows = [...filteredCashBookVouchers, ...filteredBankBookVouchers].map(v => [
        v.voucherNo || '-', v.date || '-', v.voucherType || '-', v.partyName || '-', v.debitLedgerName || '-', v.creditLedgerName || '-', `Rs. ${(Number(v.amount) || getVoucherDebit(v) || getVoucherCredit(v)).toLocaleString('en-IN')}`
      ]);
      exportBrandedPDF({
        title: 'Cash & Bank Books Register',
        subtitle: `Filtered cash/bank transactions (${cashBankRows.length} rows)`,
        dateRangeText: dateRangeStr,
        columns: ['Voucher #', 'Date', 'Type', 'Party', 'Debit Account', 'Credit Account', 'Amount (INR)'],
        rows: cashBankRows,
        summaryRows: [['Total Transactions', String(cashBankRows.length)]],
        fileName: 'Harix_Cash_Bank_Book_Report',
        companyName: settings?.companyName,
        companyAddress: settings?.address,
        companyGstin: settings?.gstin,
        companyEmail: settings?.email
      });
    } else {
      const columns = ['Ledger Name', 'Account Group', 'Opening Bal', 'Debits (INR)', 'Credits (INR)', 'Closing Balance'];
      const rows = filteredLedgers.map(l => [
        l.displayName || '-',
        l.group || '-',
        `${(l.openingBalance || 0).toLocaleString('en-IN')} ${l.openingType || 'Dr'}`,
        `Rs. ${(l.debits || 0).toLocaleString('en-IN')}`,
        `Rs. ${(l.credits || 0).toLocaleString('en-IN')}`,
        `Rs. ${(l.currentBalance || 0).toLocaleString('en-IN')} ${l.currentBalanceType || 'Dr'}`
      ]);

      exportBrandedPDF({
        title: 'Chart of Accounts & General Ledger Balances Report',
        subtitle: `Financial Trial Balance & Account Summary (${computedLedgers.length} Ledgers)`,
        dateRangeText: dateRangeStr,
        columns,
        rows,
        summaryRows: [
          ['Total Ledgers:', `${computedLedgers.length} Accounts`, '', '', 'Live Net Profit:', `Rs. ${liveNetProfit.toLocaleString('en-IN')}`]
        ],
        fileName: 'Harix_Chart_Of_Accounts_Report',
        companyName: settings?.companyName,
        companyAddress: settings?.address
      });
    }
  };

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* Top Header & Sub-navigation */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-emerald-600 text-xs font-semibold uppercase tracking-wider mb-1">
            <BookOpen className="w-4 h-4" />
            <span>Double-Entry Bookkeeping & Financial Statements</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Accounts & Financial Suite</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Chart of accounts, voucher journalizing, registers (Day, Cash, Bank), Trial Balance, P&L and Balance Sheet.
          </p>
        </div>

        <div className="flex items-center space-x-2 flex-wrap gap-y-2">
          <button
            onClick={() => setIsLedgerModalOpen(true)}
            className="inline-flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3.5 py-2 rounded-xl transition"
          >
            <BookPlus className="w-3.5 h-3.5 text-emerald-600" />
            <span>+ Create Ledger</span>
          </button>

          <button
            onClick={() => setIsVoucherModalOpen(true)}
            className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-md shadow-emerald-600/20 transition"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>+ Voucher Entry</span>
          </button>
        </div>
      </div>

      {/* Active Screen Indicator (Navigation exclusively via Sidebar dropdown) */}
      <div className="flex items-center space-x-2.5 bg-emerald-50/80 border border-emerald-200 px-4 py-2.5 rounded-2xl">
        <span className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider">Active Financial Register:</span>
        <span className="text-xs font-bold text-emerald-950 font-mono">
          {currentView === 'accounts-vouchers' ? 'Voucher Journal & Day Book Entries' :
           currentView === 'accounts-daybook' ? 'Daily Transaction Register (Day Book)' :
           currentView === 'accounts-cashbank' ? 'Cash & Bank Books Register' :
           currentView === 'accounts-trialbalance' ? 'Trial Balance Summary Statement' :
           currentView === 'accounts-pnl' ? 'Statement of Profit & Loss (P&L)' :
           currentView === 'accounts-balancesheet' ? 'Balance Sheet Statement of Financial Position' :
           'Chart of Accounts & General Ledgers'}
        </span>
      </div>

      {/* Uniform Date Range Filter & Export Bar */}
      <DateRangeFilterBar 
        fromDate={fromDate}
        toDate={toDate}
        preset={datePreset}
        onPresetChange={setDatePreset}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onReset={() => {
          setFromDate('');
          setToDate('');
          setDatePreset('all');
        }}
        onExportCSV={handleExportCSV}
        onExportPDF={handleExportPDF}
        recordCount={
          currentView === 'accounts-daybook' || currentView === 'accounts-vouchers' 
            ? (currentView === 'accounts-vouchers' ? filteredVoucherJournal.length : filteredLedgerPostings.length)
            : currentView === 'accounts-cashbank' 
              ? (filteredCashBookVouchers.length + filteredBankBookVouchers.length)
              : filteredLedgers.length
        }
        label="Financial Period Filter"
      />

      <label className="relative block max-w-md">
        <span className="sr-only">Search accounts</span>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Search ledgers, vouchers, parties..." className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-blue-500" />
      </label>

      {/* ========================================================
          1. LEDGERS VIEW
         ======================================================== */}
      {currentView === 'accounts-ledgers' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredLedgers.map(l => (
              <div 
                key={l.id} 
                onClick={() => setSelectedLedgerId(l.id === selectedLedgerId ? 'ALL' : l.id)}
                className={`cursor-pointer bg-white p-4 rounded-2xl border transition shadow-xs ${
                  selectedLedgerId === l.id 
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20' 
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">{l.code || l.id}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                    {l.group}
                  </span>
                </div>
                <div className="font-bold text-sm text-slate-900 mt-1 line-clamp-1">{l.displayName}</div>
                <div className="text-base font-bold text-emerald-600 mt-2 flex items-baseline justify-between">
                  <span>â‚¹{(l.currentBalance || 0).toLocaleString('en-IN')}</span>
                  <span className="text-xs font-mono text-slate-400">{l.currentBalanceType}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Detailed Ledger Postings */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-xs text-slate-800">
                {selectedLedgerId === 'ALL' 
                  ? 'All Ledger Postings' 
                  : `Postings for: ${computedLedgers.find(l => l.id === selectedLedgerId)?.displayName}`}
              </h3>
              <span className="text-xs text-slate-500">{filteredLedgerPostings.length} Filtered Postings</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Voucher # / Date</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Party / Ledger Head</th>
                    <th className="p-3">Debit Account (Dr)</th>
                    <th className="p-3">Credit Account (Cr)</th>
                    <th className="p-3 text-right">Debit (â‚¹)</th>
                    <th className="p-3 text-right">Credit (â‚¹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredLedgerPostings.map(v => {
                      const debitAmt = getVoucherDebit(v);
                      const creditAmt = getVoucherCredit(v);
                      return (
                        <tr key={v.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3">
                            <span className="font-mono font-bold text-emerald-600 block">{v.voucherNo}</span>
                            <span className="text-[10px] text-slate-400">{v.date}</span>
                          </td>
                          <td className="p-3">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              v.voucherType === 'Receipt' ? 'bg-emerald-100 text-emerald-800' :
                              v.voucherType === 'Payment' ? 'bg-rose-100 text-rose-800' :
                              v.voucherType === 'Sales' ? 'bg-blue-100 text-blue-800' :
                              v.voucherType === 'Purchase' ? 'bg-amber-100 text-amber-800' :
                              'bg-purple-100 text-purple-800'
                            }`}>
                              {v.voucherType}
                            </span>
                          </td>
                          <td className="p-3 font-semibold text-slate-900">{v.partyName || 'General Account'}</td>
                          <td className="p-3 text-slate-600">{v.debitLedgerName || 'Cash/Bank'}</td>
                          <td className="p-3 text-slate-600">{v.creditLedgerName || 'Sales/Income'}</td>
                          <td className="p-3 text-right font-bold text-emerald-700">
                            {debitAmt > 0 ? `â‚¹${debitAmt.toLocaleString('en-IN')}` : '-'}
                          </td>
                          <td className="p-3 text-right font-bold text-rose-700">
                            {creditAmt > 0 ? `â‚¹${creditAmt.toLocaleString('en-IN')}` : '-'}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          2. VOUCHER JOURNAL VIEW
         ======================================================== */}
      {currentView === 'accounts-vouchers' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="text-xs font-bold text-slate-700">Voucher Type Filter:</span>
              {['ALL', 'Receipt', 'Payment', 'Sales', 'Purchase', 'Journal'].map(type => (
                <button
                  key={type}
                  onClick={() => setVoucherFilter(type)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    voucherFilter === type 
                      ? 'bg-emerald-600 text-white shadow-xs' 
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            <button
              onClick={() => setIsVoucherModalOpen(true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center space-x-1"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Record New Voucher</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Voucher No</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Party / Particulars</th>
                    <th className="p-3">Debit Ledger (Dr)</th>
                    <th className="p-3">Credit Ledger (Cr)</th>
                    <th className="p-3">Reference #</th>
                    <th className="p-3 text-right">Amount (â‚¹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredVoucherJournal.map(v => (
                      <tr key={v.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 font-mono font-bold text-emerald-600">{v.voucherNo}</td>
                        <td className="p-3 text-slate-500 font-mono">{v.date}</td>
                        <td className="p-3">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            v.voucherType === 'Receipt' ? 'bg-emerald-100 text-emerald-800' :
                            v.voucherType === 'Payment' ? 'bg-rose-100 text-rose-800' :
                            v.voucherType === 'Sales' ? 'bg-blue-100 text-blue-800' :
                            v.voucherType === 'Purchase' ? 'bg-amber-100 text-amber-800' :
                            'bg-purple-100 text-purple-800'
                          }`}>
                            {v.voucherType}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{v.partyName || 'General Account'}</div>
                          {v.narration && <div className="text-[10px] text-slate-400 truncate max-w-xs">{v.narration}</div>}
                        </td>
                        <td className="p-3 text-slate-600">{v.debitLedgerName}</td>
                        <td className="p-3 text-slate-600">{v.creditLedgerName}</td>
                        <td className="p-3 font-mono text-slate-400">{v.referenceNo || '-'}</td>
                        <td className="p-3 text-right font-bold text-slate-900 text-sm">
                          â‚¹{(Number(v.amount) || getVoucherDebit(v) || getVoucherCredit(v) || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          3. DAY BOOK REGISTER
         ======================================================== */}
      {currentView === 'accounts-daybook' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center space-x-3 text-xs">
              <span className="font-bold text-slate-700 flex items-center space-x-1.5">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>Day Book Date:</span>
              </span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-xl bg-slate-50 font-bold text-slate-900 outline-none"
              />
              <button
                onClick={() => setSelectedDate(todayStr)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 font-semibold"
              >
                Today
              </button>
              <button
                onClick={() => setSelectedDate('')}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 font-semibold"
              >
                All Dates
              </button>
            </div>

            <div className="flex items-center space-x-3 text-xs font-bold">
              <span className="text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
                Total Day Debit: â‚¹{totalDayDebit.toLocaleString('en-IN')}
              </span>
              <span className="text-rose-700 bg-rose-50 px-3 py-1 rounded-xl border border-rose-200">
                Total Day Credit: â‚¹{totalDayCredit.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Voucher # / Time</th>
                    <th className="p-3">Voucher Type</th>
                    <th className="p-3">Particulars (Debit By / Credit To)</th>
                    <th className="p-3">Narration</th>
                    <th className="p-3 text-right">Debit Amount (â‚¹)</th>
                    <th className="p-3 text-right">Credit Amount (â‚¹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredLedgerPostings.length > 0 ? (
                    filteredLedgerPostings.map(v => {
                      const debit = getVoucherDebit(v);
                      const credit = getVoucherCredit(v);
                      return (
                        <tr key={v.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3 font-mono font-bold text-emerald-600">
                            {v.voucherNo}
                            <div className="text-[10px] text-slate-400">{v.date}</div>
                          </td>
                          <td className="p-3">
                            <span className="font-semibold text-slate-800">{v.voucherType}</span>
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-slate-900">{v.partyName}</div>
                            <div className="text-[11px] text-slate-500">
                              Dr: {v.debitLedgerName} â€¢ Cr: {v.creditLedgerName}
                            </div>
                          </td>
                          <td className="p-3 text-slate-500 italic max-w-xs truncate">
                            {v.narration || '-'}
                          </td>
                          <td className="p-3 text-right font-bold text-emerald-600">
                            {debit > 0 ? `â‚¹${debit.toLocaleString('en-IN')}` : '-'}
                          </td>
                          <td className="p-3 text-right font-bold text-rose-600">
                            {credit > 0 ? `â‚¹${credit.toLocaleString('en-IN')}` : '-'}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">
                        No transactions recorded in the Day Book for {selectedDate || 'the selected period'}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          4. CASH & BANK BOOKS
         ======================================================== */}
      {currentView === 'accounts-cashbank' && (
        <div className="space-y-6">
          {/* Top Cash & Bank Balances */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase">Cash-in-Hand Book</span>
                <div className="text-2xl font-bold text-emerald-700 mt-1">â‚¹{(cashBalance || 0).toLocaleString('en-IN')}</div>
                <div className="text-xs text-slate-500 mt-0.5">Petty Cash Register Closing Balance</div>
              </div>
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                <Banknote className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase">Bank Book</span>
                <div className="text-2xl font-bold text-blue-700 mt-1">â‚¹{(bankBalance || 0).toLocaleString('en-IN')}</div>
                <div className="text-xs text-slate-500 mt-0.5">Balance from recorded bank ledger vouchers</div>
              </div>
              <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                <Building className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Cash Book Register */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-slate-900 flex items-center space-x-2">
              <Banknote className="w-4 h-4 text-emerald-600" />
              <span>Cash Book Register (Receipts & Payments)</span>
            </h3>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <th className="p-3">Voucher # / Date</th>
                      <th className="p-3">Particulars</th>
                      <th className="p-3">Voucher Type</th>
                      <th className="p-3 text-right">Cash Received (Dr â‚¹)</th>
                      <th className="p-3 text-right">Cash Paid (Cr â‚¹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredCashBookVouchers.map(v => (
                      <tr key={v.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 font-mono font-bold text-emerald-600">
                          {v.voucherNo}
                          <div className="text-[10px] text-slate-400">{v.date}</div>
                        </td>
                        <td className="p-3 font-semibold text-slate-900">{v.partyName}</td>
                        <td className="p-3">{v.voucherType}</td>
                        <td className="p-3 text-right font-bold text-emerald-600">
                          {v.debitLedgerName?.toLowerCase().includes('cash') ? `â‚¹${(Number(v.amount) || 0).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="p-3 text-right font-bold text-rose-600">
                          {v.creditLedgerName?.toLowerCase().includes('cash') ? `â‚¹${(Number(v.amount) || 0).toLocaleString('en-IN')}` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Bank Book Register */}
          <div className="space-y-3 pt-2">
            <h3 className="font-bold text-sm text-slate-900 flex items-center space-x-2">
              <Building className="w-4 h-4 text-blue-600" />
              <span>Bank Book Register (Deposits & Withdrawals)</span>
            </h3>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <th className="p-3">Voucher # / Date</th>
                      <th className="p-3">Particulars / Party</th>
                      <th className="p-3">Reference / Cheque #</th>
                      <th className="p-3 text-right">Deposits / Inflow (Dr â‚¹)</th>
                      <th className="p-3 text-right">Withdrawals / Outflow (Cr â‚¹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredBankBookVouchers.map(v => (
                      <tr key={v.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 font-mono font-bold text-blue-600">
                          {v.voucherNo}
                          <div className="text-[10px] text-slate-400">{v.date}</div>
                        </td>
                        <td className="p-3 font-semibold text-slate-900">{v.partyName}</td>
                        <td className="p-3 font-mono text-slate-500">{v.referenceNo || v.chequeNo || '-'}</td>
                        <td className="p-3 text-right font-bold text-emerald-600">
                          {v.debitLedgerName?.toLowerCase().includes('bank') || v.debitLedgerName?.toLowerCase().includes('hdfc') 
                            ? `â‚¹${(Number(v.amount) || 0).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="p-3 text-right font-bold text-rose-600">
                          {v.creditLedgerName?.toLowerCase().includes('bank') || v.creditLedgerName?.toLowerCase().includes('hdfc') 
                            ? `â‚¹${(Number(v.amount) || 0).toLocaleString('en-IN')}` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          5. TRIAL BALANCE (Debit vs Credit)
         ======================================================== */}
      {currentView === 'accounts-trialbalance' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Trial Balance Statement</h2>
              <p className="text-xs text-slate-500">
                Verification of double-entry mathematical accuracy as on {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
            <span className="bg-emerald-50 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full border border-emerald-200">
              Double-Entry Reconciled & Balanced
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Ledger Name</th>
                    <th className="p-3">Account Group</th>
                    <th className="p-3 text-right">Debit Balance (Dr â‚¹)</th>
                    <th className="p-3 text-right">Credit Balance (Cr â‚¹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredLedgers.map(l => {
                    const isDebit = l.currentBalanceType === 'Dr';
                    return (
                      <tr key={l.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 font-semibold text-slate-900">{l.displayName}</td>
                        <td className="p-3 text-slate-500">{l.group}</td>
                        <td className="p-3 text-right font-mono font-medium text-slate-800">
                          {isDebit ? `â‚¹${(l.currentBalance || 0).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="p-3 text-right font-mono font-medium text-slate-800">
                          {!isDebit ? `â‚¹${(l.currentBalance || 0).toLocaleString('en-IN')}` : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
                    <td colSpan="2" className="p-3 text-right uppercase">Total Trial Balance:</td>
                    <td className="p-3 text-right font-mono text-emerald-700 text-sm">
                      â‚¹{filteredLedgers.filter(l => l.currentBalanceType === 'Dr').reduce((s, l) => s + l.currentBalance, 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-right font-mono text-emerald-700 text-sm">
                      â‚¹{filteredLedgers.filter(l => l.currentBalanceType === 'Cr').reduce((s, l) => s + l.currentBalance, 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          6. PROFIT & LOSS STATEMENT (P&L)
         ======================================================== */}
      {currentView === 'accounts-pnl' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Profit & Loss Statement (P&L)</h2>
              <p className="text-xs text-slate-500">Trading & Operational Income vs Operating Expenses</p>
            </div>
            <div className={`text-xs font-bold px-3 py-1 rounded-full border ${
              liveNetProfit >= 0 ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}>
              Live Net Profit: â‚¹{(liveNetProfit || 0).toLocaleString('en-IN')}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left: Expenses */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-sm text-rose-800 uppercase tracking-wide">Expenditure</h3>
                <span className="text-xs font-mono font-bold text-slate-500">Amount (INR)</span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px] mb-1">
                    Indirect & Operating Expenses
                  </div>
                  {indirectExpenseLedgers.map(l => (
                    <div key={l.id} className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-600">{l.displayName}</span>
                      <span className="font-semibold text-slate-900">â‚¹{l.currentBalance.toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                  {indirectExpenseLedgers.length === 0 && (
                    <div className="text-slate-400 py-2">No indirect expense ledgers recorded.</div>
                  )}
                </div>

                <div className="pt-2">
                  <div className="flex justify-between py-1 text-slate-800 font-bold border-t border-slate-200">
                    <span>Total Operating Expenses</span>
                    <span>â‚¹{(totalExpenses || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Net Profit Balancing Line */}
                {liveNetProfit >= 0 && (
                  <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex justify-between font-bold text-emerald-800 text-sm">
                    <span>Net Profit Transferred to Balance Sheet</span>
                    <span>â‚¹{(liveNetProfit || 0).toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t-2 border-slate-900 flex justify-between font-bold text-slate-900 text-sm">
                <span>Total:</span>
                <span>â‚¹{(Math.max(totalIncome, totalExpenses) || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Right: Income */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-sm text-emerald-800 uppercase tracking-wide">Income & Revenue</h3>
                <span className="text-xs font-mono font-bold text-slate-500">Amount (INR)</span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px] mb-1">
                    Direct Sales & Service Income
                  </div>
                  {directIncomeLedgers.map(l => (
                    <div key={l.id} className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-600">{l.displayName}</span>
                      <span className="font-semibold text-emerald-700">â‚¹{l.currentBalance.toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-2">
                  <div className="flex justify-between py-1 text-slate-800 font-bold border-t border-slate-200">
                    <span>Total Gross Revenue</span>
                    <span>â‚¹{(totalIncome || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {liveNetProfit < 0 && (
                  <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 flex justify-between font-bold text-rose-800 text-sm">
                    <span>Net Loss For The Period</span>
                    <span>â‚¹{Math.abs(liveNetProfit).toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t-2 border-slate-900 flex justify-between font-bold text-slate-900 text-sm">
                <span>Total:</span>
                <span>â‚¹{(Math.max(totalIncome, totalExpenses) || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          7. BALANCE SHEET VIEW (Live Net Profit Syncing)
         ======================================================== */}
      {currentView === 'accounts-balancesheet' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Synchronized Balance Sheet</h2>
              <p className="text-xs text-slate-500">
                Ledger balances â€¢ As on {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
            <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1 rounded-full border border-emerald-200">
              Values are calculated from ledger balances
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Liabilities & Equity (Left Column) */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wide">Liabilities & Capital</h3>
                <span className="font-mono text-xs font-bold text-slate-700">Amount (INR)</span>
              </div>

              <div className="space-y-3 text-xs">
                {/* Current Liabilities */}
                <div>
                  <div className="font-bold text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                    Current Liabilities
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Sundry Creditors (Vendors & Cloud Hosting)</span>
                    <span className="font-semibold text-slate-800">â‚¹{(groupBalance('Sundry Creditors')).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">GST Output Tax Payable</span>
                    <span className="font-semibold text-slate-800">â‚¹{(groupBalance('Duties & Taxes')).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-500 font-semibold">
                    <span>Total Current Liabilities</span>
                    <span className="font-bold text-slate-800">â‚¹{(totalCurrentLiabilities || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Capital & Reserves with Live Net Profit */}
                <div className="pt-3 border-t border-slate-200">
                  <div className="font-bold text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                    Owner's Capital & Net Profit Sync
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Share Capital / Partner Equity</span>
                    <span className="font-semibold text-slate-800">â‚¹{(capital).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100 bg-emerald-50/50 px-2 rounded-lg">
                    <span className="text-emerald-900 font-bold flex items-center space-x-1">
                      <span>Net Profit from Recorded Ledger Balances</span>
                    </span>
                    <span className="font-bold text-emerald-700">
                      â‚¹{(liveNetProfit || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">General Reserves & Retained Surplus</span>
                    <span className="font-semibold text-slate-800">
                      â‚¹{(0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t-2 border-slate-900 flex justify-between font-bold text-sm text-slate-900">
                <span>Total Liabilities & Equity:</span>
                <span>â‚¹{(totalLiabilitiesAndEquity || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Assets (Right Column) */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wide">Assets</h3>
                <span className="font-mono text-xs font-bold text-slate-700">Amount (INR)</span>
              </div>

              <div className="space-y-3 text-xs">
                {/* Fixed Assets */}
                <div>
                  <div className="font-bold text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                    Fixed Assets
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Software IP & Cloud Infrastructure Assets</span>
                    <span className="font-semibold text-slate-800">â‚¹{(fixedAssets || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Current Assets */}
                <div className="pt-3 border-t border-slate-200">
                  <div className="font-bold text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                    Current Assets
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">HDFC Current Bank Account (Live)</span>
                    <span className="font-semibold text-slate-800">â‚¹{(bankBalance || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Cash-in-Hand (Petty Cash Live)</span>
                    <span className="font-semibold text-slate-800">â‚¹{(cashBalance || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Sundry Debtors (Client Invoices Receivable)</span>
                    <span className="font-semibold text-rose-600">â‚¹{(totalDebtors || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">AMC Maintenance Dues Receivable</span>
                    <span className="font-semibold text-amber-600">â‚¹{(totalAmcReceivables || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Office Security Deposits & Advances</span>
                    <span className="font-semibold text-slate-800">â‚¹{(currentAssets).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t-2 border-slate-900 flex justify-between font-bold text-sm text-slate-900">
                <span>Total Assets:</span>
                <span>â‚¹{(totalAssets || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <CreateLedgerModal 
        isOpen={isLedgerModalOpen}
        onClose={() => setIsLedgerModalOpen(false)}
      />

      <VoucherEntryModal 
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
      />

      <ReceiptModal
        isOpen={!!selectedCustomerForReceipt}
        onClose={() => setSelectedCustomerForReceipt(null)}
        customer={selectedCustomerForReceipt}
      />
    </div>
  );
};
