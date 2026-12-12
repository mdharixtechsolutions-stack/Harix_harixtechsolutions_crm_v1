import React, { useEffect, useState } from 'react';
import { CreditCard, X } from 'lucide-react';

const paymentModes = ['UPI', 'Bank Transfer (NEFT/RTGS)', 'Cheque', 'Cash'];

export const PaymentCollectionModal = ({ isOpen, customer, invoices = [], totalBalanceDue = 0, onClose, onConfirm, isSaving = false }) => {
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState(paymentModes[0]);
  const [referenceNo, setReferenceNo] = useState('');

  const openInvoices = invoices.filter(invoice => Number(invoice.dueAmount ?? (Number(invoice.totalAmount) - Number(invoice.paidAmount || 0))) > 0);
  const previousBalance = Math.max(0, Number(totalBalanceDue) || openInvoices.reduce((sum, invoice) => sum + (Number(invoice.dueAmount) || 0), 0));
  const amountNumber = Number(amount) || 0;
  const remainingBalance = Math.max(0, previousBalance - amountNumber);

  useEffect(() => {
    if (!isOpen) return;
    setAmount('');
    setMode(paymentModes[0]);
    setReferenceNo('');
  }, [isOpen, customer?.id]);

  if (!isOpen || !customer || previousBalance <= 0) return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!Number.isFinite(amountNumber) || amountNumber <= 0 || amountNumber > previousBalance) {
      window.alert('Enter a payment amount greater than zero and no more than the remaining balance.');
      return;
    }
    onConfirm({
      invoiceIds: openInvoices.map(invoice => invoice.id),
      invoiceNos: openInvoices.map(invoice => invoice.invoiceNo).filter(Boolean),
      customerId: customer.id,
      previousBalance,
      amount: amountNumber,
      mode,
      referenceNo: referenceNo.trim()
    });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm">
      <section role="dialog" aria-modal="true" aria-labelledby="payment-collection-title" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div><h2 id="payment-collection-title" className="text-base font-bold text-slate-900">Collect Client Payment</h2><p className="mt-1 text-xs text-slate-500">{customer.companyName} · {customer.customerId}</p></div>
          <button type="button" onClick={onClose} disabled={isSaving} aria-label="Close payment modal" className="rounded-lg p-2 text-slate-500 hover:bg-slate-200"><X className="h-4 w-4" /></button>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div><p className="text-[10px] font-bold uppercase text-slate-500">Open Invoices</p><p className="mt-1 font-mono font-bold text-blue-700">{openInvoices.map(invoice => invoice.invoiceNo).filter(Boolean).join(', ') || `BAL-${customer.customerId}`}</p></div>
            <div><p className="text-[10px] font-bold uppercase text-slate-500">Previous Balance</p><p className="mt-1 font-mono font-bold text-rose-700">₹{previousBalance.toLocaleString('en-IN')}</p></div>
          </div>

          <label className="block space-y-1 font-semibold text-slate-700">Amount Paying Now (₹)
            <input type="number" min="0.01" max={previousBalance} step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold outline-none focus:border-blue-500" />
          </label>
          {amountNumber > previousBalance && <p role="alert" className="text-rose-700">Payment cannot exceed the remaining balance.</p>}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 font-semibold text-slate-700">Payment Mode
              <select value={mode} onChange={event => setMode(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal">
                {paymentModes.map(paymentMode => <option key={paymentMode} value={paymentMode}>{paymentMode}</option>)}
              </select>
            </label>
            <label className="space-y-1 font-semibold text-slate-700">Transaction / UTR Reference
              <input value={referenceNo} onChange={event => setReferenceNo(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-blue-500" />
            </label>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <span className="font-semibold text-emerald-900">Remaining Balance Due</span>
            <span className="font-mono text-base font-bold text-emerald-800">₹{remainingBalance.toLocaleString('en-IN')}</span>
          </div>

          <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={isSaving} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={isSaving || amountNumber <= 0 || amountNumber > previousBalance} className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"><CreditCard className="h-4 w-4" />{isSaving ? 'Recording...' : 'Confirm Payment & Generate Receipt'}</button>
          </footer>
        </form>
      </section>
    </div>
  );
};

export default PaymentCollectionModal;
