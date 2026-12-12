import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { generateReceiptPDF } from '../../utils/pdfGenerator';
import { getCustomerBalance } from '../../utils/customerBalance';
import { 
  Receipt, 
  X, 
  CheckCircle, 
  Printer, 
  CreditCard, 
  Building, 
  FileText,
  AlertCircle
} from 'lucide-react';

export const ReceiptModal = ({ isOpen, onClose, customer, onCollectAMC }) => {
  const { recordPaymentReceipt, settings, invoices = [], receipts = [] } = useApp();

  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('Bank Transfer / NEFT');
  const [referenceNo, setReferenceNo] = useState('');
  const [settlementCategory, setSettlementCategory] = useState('Invoice + AMC Dues');
  const [notes, setNotes] = useState('');
  const [generatedReceipt, setGeneratedReceipt] = useState(null);

  useEffect(() => {
    if (customer) {
      const { totalDue } = getCustomerBalance(customer, invoices, receipts);
      setSettlementCategory(totalDue > 0 ? 'Invoice + AMC Dues' : 'Advance Implementation Milestone');
      setAmount(totalDue > 0 ? String(totalDue) : '');
      setReferenceNo(`TXN-${Date.now().toString().slice(-6)}`);
      setNotes('');
      setGeneratedReceipt(null);
    }
  }, [customer?.id, customer?.customerId, isOpen]);

  if (!isOpen || !customer) return null;

  const { invoiceDue, amcDue } = getCustomerBalance(customer, invoices, receipts);
  const totalDue = invoiceDue + amcDue;
  const amountValue = Number(amount) || 0;
  const isAdvancePayment = settlementCategory === 'Advance Implementation Milestone';
  const maxPayment = settlementCategory === 'Invoice Partial Settlement' ? invoiceDue
    : settlementCategory === 'AMC Annual Renewal' ? amcDue
      : totalDue;
  let appliedToInvoice = 0;
  let appliedToAmc = 0;
  let advanceAmount = 0;
  if (isAdvancePayment) {
    // Apply received money to open dues first; only any excess remains as advance.
    appliedToInvoice = Math.min(invoiceDue, amountValue);
    appliedToAmc = Math.min(amcDue, Math.max(0, amountValue - appliedToInvoice));
    advanceAmount = Math.max(0, amountValue - appliedToInvoice - appliedToAmc);
  } else if (settlementCategory === 'Invoice Partial Settlement') {
    appliedToInvoice = amountValue;
  } else if (settlementCategory === 'AMC Annual Renewal') {
    appliedToAmc = amountValue;
  } else {
    appliedToInvoice = Math.min(invoiceDue, amountValue);
    appliedToAmc = Math.min(amcDue, Math.max(0, amountValue - appliedToInvoice));
  }
  const balanceAfterReceipt = Math.max(0, totalDue - appliedToInvoice - appliedToAmc);
  const canSaveReceipt = amountValue > 0 && (isAdvancePayment || amountValue <= maxPayment);

  const handleSettlementCategoryChange = (value) => {
    setSettlementCategory(value);
    if (value === 'Advance Implementation Milestone') {
      setAmount('');
      return;
    }
    const nextMaximum = value === 'Invoice Partial Settlement' ? invoiceDue
      : value === 'AMC Annual Renewal' ? amcDue
        : totalDue;
    setAmount(nextMaximum > 0 ? String(nextMaximum) : '');
  };

  const handleGenerateReceipt = async (e) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0 || (!isAdvancePayment && numAmount > maxPayment)) {
      alert(isAdvancePayment ? 'Please enter a valid advance amount.' : 'Received amount cannot be greater than the selected outstanding balance.');
      return;
    }

    if (appliedToAmc > 0 && onCollectAMC) {
      const savedPayment = await onCollectAMC(appliedToAmc);
      if (!savedPayment) return;
    }

    const receipt = recordPaymentReceipt({
      customerId: customer.customerId || customer.id,
      customerName: customer.name,
      companyName: customer.companyName,
      amount: numAmount,
      invoiceOutstanding: invoiceDue,
      amcOutstanding: amcDue,
      previousBalance: totalDue,
      appliedToInvoice,
      appliedToAmc,
      advanceAmount,
      mode,
      referenceNo,
      settlementCategory,
      notes,
    });

    if (!receipt) return;
    setGeneratedReceipt(receipt);
  };

  const handleDownloadPDF = () => {
    if (generatedReceipt) {
      generateReceiptPDF(generatedReceipt, settings);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="bg-white/20 p-2 rounded-xl">
              <Receipt className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-base">Generate Payment Receipt</h3>
              <p className="text-xs text-emerald-100">{customer.companyName} • {customer.customerId}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-white/80 hover:text-white p-1.5 hover:bg-white/10 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Outstanding Balance Breakdown Banner */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Auto-Fetched Outstanding Balance Breakdown
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="bg-white p-2.5 rounded-lg border border-slate-100 shadow-xs">
                <div className="text-[10px] text-slate-500 font-medium">Pending Invoices</div>
                <div className="text-sm font-bold text-rose-600">
                  ₹{invoiceDue.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-100 shadow-xs">
                <div className="text-[10px] text-slate-500 font-medium">Existing Advance</div>
                <div className="text-sm font-bold text-blue-700">
                  ₹{(Number(customer.advanceBalance) || 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-100 shadow-xs">
                <div className="text-[10px] text-slate-500 font-medium">AMC Dues</div>
                <div className="text-sm font-bold text-amber-600">
                  ₹{amcDue.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-emerald-50 p-2.5 rounded-lg border border-emerald-200 shadow-xs">
                <div className="text-[10px] text-emerald-700 font-medium">Total Receivable</div>
                <div className="text-sm font-bold text-emerald-700">
                  ₹{totalDue.toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          </div>

          {!generatedReceipt ? (
            <form onSubmit={handleGenerateReceipt} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Received Amount (INR) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    min="1"
                    max={isAdvancePayment ? undefined : maxPayment}
                    step="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    className="w-full pl-8 pr-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                    placeholder="Enter amount"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">Payment Allocation Preview</div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[10px]">
                  <div><span className="block text-slate-500">Balance before</span><strong className="text-slate-800">₹{totalDue.toLocaleString('en-IN')}</strong></div>
                  <div><span className="block text-slate-500">Invoice applied</span><strong className="text-slate-800">₹{appliedToInvoice.toLocaleString('en-IN')}</strong></div>
                  <div><span className="block text-slate-500">AMC applied</span><strong className="text-slate-800">₹{appliedToAmc.toLocaleString('en-IN')}</strong></div>
                  <div><span className="block text-slate-500">New advance</span><strong className="text-blue-700">₹{advanceAmount.toLocaleString('en-IN')}</strong></div>
                  <div><span className="block text-slate-500">Balance after</span><strong className="text-emerald-700">₹{balanceAfterReceipt.toLocaleString('en-IN')}</strong></div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-emerald-500 outline-none"
                  >
                    <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                    <option value="UPI / QR Code">UPI / QR Code</option>
                    <option value="Cheque / DD">Cheque / DD</option>
                    <option value="Cash / Petty Cash">Cash / Petty Cash</option>
                    <option value="Credit / Debit Card">Credit / Debit Card</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Reference / UTR / Cheque No</label>
                  <input
                    type="text"
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    placeholder="e.g. UTR-882299"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Settlement Head / Category</label>
                <select
                  value={settlementCategory}
                  onChange={(e) => handleSettlementCategoryChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-emerald-500 outline-none"
                >
                  <option value="Invoice + AMC Dues">Invoice + AMC Dues Combined</option>
                  <option value="Invoice Partial Settlement">Invoice Partial Settlement</option>
                  <option value="AMC Annual Renewal">AMC Annual Renewal</option>
                  <option value="Advance Implementation Milestone">Advance Implementation Milestone</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Narration / Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Optional internal remarks..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSaveReceipt}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-md shadow-emerald-600/20 transition flex items-center space-x-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Generate & Save Receipt</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-800">Receipt Generated Successfully!</h4>
                <p className="text-xs text-slate-500 font-mono mt-0.5">{generatedReceipt.receiptNo}</p>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-left space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Company:</span>
                  <span className="font-bold text-slate-900">{generatedReceipt.companyName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Amount Received:</span>
                  <span className="font-bold text-emerald-700">₹{(generatedReceipt.amount || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Balance Before:</span>
                  <span className="font-medium text-slate-800">₹{(generatedReceipt.previousBalance || 0).toLocaleString('en-IN')}</span>
                </div>
                {generatedReceipt.appliedToInvoice > 0 && <div className="flex justify-between"><span className="text-slate-600">Applied to Invoices:</span><span className="font-medium text-slate-800">₹{generatedReceipt.appliedToInvoice.toLocaleString('en-IN')}</span></div>}
                {generatedReceipt.appliedToAmc > 0 && <div className="flex justify-between"><span className="text-slate-600">Applied to AMC:</span><span className="font-medium text-slate-800">₹{generatedReceipt.appliedToAmc.toLocaleString('en-IN')}</span></div>}
                {generatedReceipt.advanceAmount > 0 && <div className="flex justify-between"><span className="text-slate-600">Added to Advance:</span><span className="font-semibold text-blue-700">₹{generatedReceipt.advanceAmount.toLocaleString('en-IN')}</span></div>}
                <div className="flex justify-between border-t border-emerald-200 pt-1">
                  <span className="font-semibold text-slate-700">Balance After:</span>
                  <span className="font-bold text-emerald-700">₹{(generatedReceipt.remainingBalance || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Payment Mode:</span>
                  <span className="font-medium text-slate-800">{generatedReceipt.mode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Accounts Voucher:</span>
                  <span className="font-mono text-blue-600">Auto-posted to Ledger</span>
                </div>
              </div>

              <div className="flex justify-center space-x-3 pt-2">
                <button
                  onClick={handleDownloadPDF}
                  className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-md shadow-blue-600/20 transition flex items-center space-x-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Download / Print Receipt PDF</span>
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
