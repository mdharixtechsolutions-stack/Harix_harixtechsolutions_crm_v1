import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, PlusCircle, FileText, CheckCircle, ArrowRightLeft, DollarSign } from 'lucide-react';

export const VoucherEntryModal = ({ isOpen, onClose }) => {
  const { addVoucher, ledgers = [] } = useApp();

  const safeLedgers = Array.isArray(ledgers) ? ledgers : [];

  const bankCashLedgers = safeLedgers.filter(l => 
    l.group === 'Bank Accounts' || l.group === 'Cash-in-hand' || l.name?.toLowerCase().includes('bank') || l.name?.toLowerCase().includes('cash')
  );

  const defaultBankLedger = bankCashLedgers[0]?.id || safeLedgers[0]?.id || '';
  const defaultOppositeLedger = safeLedgers.find(l => l.id !== defaultBankLedger)?.id || safeLedgers[0]?.id || '';

  const [formData, setFormData] = useState({
    voucherType: 'Receipt', // Receipt, Payment, Sales, Purchase, Journal
    date: new Date().toISOString().split('T')[0],
    amount: '',
    debitLedgerId: defaultBankLedger,
    creditLedgerId: defaultOppositeLedger,
    partyName: '',
    referenceNo: '',
    narration: ''
  });

  if (!isOpen) return null;

  const handleVoucherTypeChange = (type) => {
    let debId = formData.debitLedgerId;
    let credId = formData.creditLedgerId;

    if (type === 'Receipt') {
      debId = bankCashLedgers[0]?.id || safeLedgers[0]?.id;
      credId = safeLedgers.find(l => l.group === 'Sundry Debtors' || l.group === 'Direct Income')?.id || safeLedgers[1]?.id;
    } else if (type === 'Payment') {
      debId = safeLedgers.find(l => l.group === 'Indirect Expense' || l.group === 'Sundry Creditors')?.id || safeLedgers[0]?.id;
      credId = bankCashLedgers[0]?.id || safeLedgers[1]?.id;
    } else if (type === 'Sales') {
      debId = safeLedgers.find(l => l.group === 'Sundry Debtors')?.id || safeLedgers[0]?.id;
      credId = safeLedgers.find(l => l.group === 'Direct Income')?.id || safeLedgers[1]?.id;
    } else if (type === 'Purchase') {
      debId = safeLedgers.find(l => l.group === 'Direct Expenses' || l.group === 'Indirect Expense')?.id || safeLedgers[0]?.id;
      credId = safeLedgers.find(l => l.group === 'Sundry Creditors' || l.group === 'Bank Accounts')?.id || safeLedgers[1]?.id;
    }

    setFormData({
      ...formData,
      voucherType: type,
      debitLedgerId: debId || safeLedgers[0]?.id,
      creditLedgerId: credId || safeLedgers[1]?.id || safeLedgers[0]?.id
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const amount = Number(formData.amount) || 0;

    if (amount <= 0) {
      alert('Please enter a valid non-zero amount for the transaction.');
      return;
    }

    if (formData.debitLedgerId === formData.creditLedgerId) {
      alert('Debit and Credit ledgers cannot be identical. Select distinct accounts for double-entry.');
      return;
    }

    const debitLedger = safeLedgers.find(l => l.id === formData.debitLedgerId);
    const creditLedger = safeLedgers.find(l => l.id === formData.creditLedgerId);

    const debitName = debitLedger?.name || debitLedger?.ledgerName || 'Debit Account';
    const creditName = creditLedger?.name || creditLedger?.ledgerName || 'Credit Account';

    const party = formData.partyName.trim() || 
      (formData.voucherType === 'Receipt' || formData.voucherType === 'Sales' ? creditName : debitName);

    addVoucher({
      voucherType: formData.voucherType,
      date: formData.date,
      amount: amount,
      debitAmount: amount,
      creditAmount: amount,
      debitLedgerId: formData.debitLedgerId,
      debitLedgerName: debitName,
      creditLedgerId: formData.creditLedgerId,
      creditLedgerName: creditName,
      partyName: party,
      ledgerName: `${debitName} / ${creditName}`,
      referenceNo: formData.referenceNo || `REF-${Date.now().toString().slice(-5)}`,
      narration: formData.narration || `${formData.voucherType} voucher posted from ${creditName} to ${debitName}`
    });

    alert(`${formData.voucherType} Voucher of ₹${amount.toLocaleString('en-IN')} posted successfully into Books of Account!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FileText className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-base">New Voucher Entry (Double Entry)</h3>
              <p className="text-[11px] text-teal-100">Journalize accounting transactions with debit & credit postings</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-xl transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* Row 1: Voucher Type & Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Voucher Type *</label>
              <select
                value={formData.voucherType}
                onChange={(e) => handleVoucherTypeChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-emerald-800 focus:border-emerald-500 outline-none"
              >
                <option value="Receipt">Receipt Voucher (Incoming Fund)</option>
                <option value="Payment">Payment Voucher (Outgoing Fund)</option>
                <option value="Sales">Sales Voucher (Invoicing)</option>
                <option value="Purchase">Purchase Voucher (Vendor Bill)</option>
                <option value="Journal">Journal Voucher (Adjustment)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Voucher Date *</label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                required
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Transaction Amount (₹) *
            </label>
            <input
              type="number"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              placeholder="e.g. 50000"
              required
              min="1"
              step="any"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-base text-slate-900 focus:border-emerald-500 outline-none"
            />
          </div>

          {/* Double Entry Accounts: Debit (By) & Credit (To) */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
            <span className="font-bold text-slate-600 uppercase text-[10px] tracking-wider flex items-center space-x-1.5">
              <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-600" />
              <span>Double-Entry Account Allocation</span>
            </span>

            {/* Debit Ledger (Dr) */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Debit Account (Dr / Received by) *
              </label>
              <select
                value={formData.debitLedgerId}
                onChange={(e) => setFormData({ ...formData, debitLedgerId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-slate-900 focus:border-emerald-500 outline-none"
              >
                {safeLedgers.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.name || l.ledgerName} ({l.group})
                  </option>
                ))}
              </select>
            </div>

            {/* Credit Ledger (Cr) */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Credit Account (Cr / Paid from / Given by) *
              </label>
              <select
                value={formData.creditLedgerId}
                onChange={(e) => setFormData({ ...formData, creditLedgerId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-slate-900 focus:border-emerald-500 outline-none"
              >
                {safeLedgers.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.name || l.ledgerName} ({l.group})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Party Name & Reference No */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Party / Client / Vendor</label>
              <input
                type="text"
                value={formData.partyName}
                onChange={(e) => setFormData({ ...formData, partyName: e.target.value })}
                placeholder="e.g. Apex Hospital, AWS Hosting, Staff"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reference / Invoice #</label>
              <input
                type="text"
                value={formData.referenceNo}
                onChange={(e) => setFormData({ ...formData, referenceNo: e.target.value })}
                placeholder="e.g. INV-2026-0042 / CHQ-991"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
              />
            </div>
          </div>

          {/* Narration */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Narration / Bookkeeping Note</label>
            <textarea
              value={formData.narration}
              onChange={(e) => setFormData({ ...formData, narration: e.target.value })}
              rows={2}
              placeholder="Being amount received / paid towards software license milestone..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-lg shadow-emerald-600/30 transition flex items-center space-x-1.5"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Record & Post Voucher</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
