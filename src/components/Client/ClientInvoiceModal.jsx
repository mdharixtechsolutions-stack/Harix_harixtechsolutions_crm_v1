import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  X, 
  Download, 
  Printer, 
  Building2, 
  CheckCircle, 
  FileText, 
  CreditCard, 
  Calendar, 
  DollarSign, 
  ArrowRight,
  TrendingUp,
  Receipt,
  AlertCircle,
  Percent,
  ShieldCheck,
  Edit2,
  RotateCcw
} from 'lucide-react';
import { generateInvoicePDF, generateReceiptPDF } from '../../utils/pdfGenerator';
import { numberToWords } from '../../utils/numberToWords';
import { getCustomerBalance } from '../../utils/customerBalance';
import { canAccessScreen } from '../../utils/accessControl';

export const ClientInvoiceModal = ({ isOpen, onClose, client }) => {
  const { settings = {}, invoices = [], paymentReceipts = [], receipts = [], updateSettings, showToast, currentUser } = useApp();
  const canEditBankDetails = canAccessScreen(currentUser, 'settings');

  const defaultInvoiceTerms = settings?.invoiceTerms || 'Invoice payment terms are not configured. Add approved terms in Settings before issuing an invoice.';

  // GST vs Non-GST mode toggle
  const [taxMode, setTaxMode] = useState('GST'); // 'GST' or 'NON_GST'
  const [customTerms, setCustomTerms] = useState(defaultInvoiceTerms);
  const [isEditingTerms, setIsEditingTerms] = useState(false);
  const [isEditingBank, setIsEditingBank] = useState(false);
  const [bankForm, setBankForm] = useState({});

  React.useEffect(() => {
    if (settings?.invoiceTerms) {
      setCustomTerms(settings.invoiceTerms);
    }
    setBankForm({
      bankName: settings?.bankName || '',
      accountName: settings?.accountName || settings?.companyName || '',
      accountNumber: settings?.accountNumber || settings?.accountNo || '',
      ifscCode: settings?.ifscCode || '',
      branch: settings?.branch || '',
      upiId: settings?.upiId || ''
    });
    setIsEditingBank(false);
  }, [settings?.invoiceTerms, settings?.bankName, settings?.accountName, settings?.accountNumber, settings?.accountNo, settings?.ifscCode, settings?.branch, settings?.upiId, settings?.companyName, isOpen]);

  const saveBankDetails = () => {
    updateSettings?.({ ...bankForm, accountNo: bankForm.accountNumber });
    setIsEditingBank(false);
    showToast?.({ title: 'Bank details updated', message: 'The official bank details are saved in company settings.', type: 'success' });
  };

  if (!isOpen || !client) return null;

  const clientInvoices = (Array.isArray(invoices) ? invoices : []).filter(invoice =>
    String(invoice.clientId || '') === String(client.id || '')
    || String(invoice.customerId || '') === String(client.customerId || '')
    || (invoice.companyName && invoice.companyName === client.companyName)
  );
  const customerReceipts = (Array.isArray(receipts) ? receipts : Array.isArray(paymentReceipts) ? paymentReceipts : []).filter(receipt =>
    String(receipt.customerId || '') === String(client.id || '')
    || String(receipt.customerId || '') === String(client.customerId || '')
    || (receipt.companyName && receipt.companyName === client.companyName)
  );
  const latestInvoice = [...clientInvoices].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0] || null;
  const isGst = latestInvoice ? latestInvoice.isGst !== false : false;
  const rawProjectValue = clientInvoices.length
    ? clientInvoices.reduce((sum, invoice) => sum + (Number(invoice.totalAmount) || 0), 0)
    : Math.max(0, Number(client.totalOrdersValue) || 0);
  const currentOutstanding = getCustomerBalance(client, clientInvoices, customerReceipts).totalDue;
  const totalReceived = customerReceipts.reduce((sum, receipt) => sum + (Number(receipt.amount) || 0), 0)
    || clientInvoices.reduce((sum, invoice) => sum + (Number(invoice.paidAmount) || 0), 0);

  const state = client.state || '-';
  const isInterState = state !== '-' && state.toLowerCase() !== 'tamil nadu';

  // Calculations
  const taxableVal = clientInvoices.length
    ? clientInvoices.reduce((sum, invoice) => sum + (Number(invoice.taxableAmount ?? invoice.subtotal) || 0), 0)
    : Math.max(0, Number(client.totalOrdersValue) || 0);
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
  let totalTax = 0;
  let grandTotal = taxableVal;

  if (isGst) {
    if (isInterState) {
      igstAmount = Math.round((taxableVal * 18) / 100);
      totalTax = igstAmount;
    } else {
      cgstAmount = Math.round((taxableVal * 9) / 100);
      sgstAmount = Math.round((taxableVal * 9) / 100);
      totalTax = cgstAmount + sgstAmount;
    }
    grandTotal = taxableVal + totalTax;
  }
  if (clientInvoices.length) {
    grandTotal = rawProjectValue;
    cgstAmount = clientInvoices.reduce((sum, invoice) => sum + (Number(invoice.cgstAmount) || 0), 0);
    sgstAmount = clientInvoices.reduce((sum, invoice) => sum + (Number(invoice.sgstAmount) || 0), 0);
    igstAmount = clientInvoices.reduce((sum, invoice) => sum + (Number(invoice.igstAmount) || 0), 0);
    totalTax = clientInvoices.reduce((sum, invoice) => sum + (Number(invoice.taxAmount) || 0), 0);
  }

  const effectiveOutstanding = currentOutstanding;
  const amountWords = numberToWords(grandTotal);
  const advanceAmount = customerReceipts.reduce((sum, receipt) => {
    const category = String(receipt.settlementCategory || '').toLowerCase();
    return sum + (category.includes('advance')
      ? (Number(receipt.appliedToInvoice) || 0) + (Number(receipt.advanceAmount) || 0)
      : (Number(receipt.advanceAmount) || 0));
  }, 0);
  const milestoneAmount = Math.max(0, totalReceived - advanceAmount);
  const clientReceipts = customerReceipts
    .map(receipt => ({
      ...receipt,
      description: receipt.settlementCategory || receipt.notes || 'Payment received',
      balanceAfter: Number(receipt.remainingBalance) || 0,
      status: 'Cleared'
    }))
    .sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')));

  const handleDownloadFullInvoice = (shouldPrint = false) => {
    const invoicePayload = latestInvoice ? {
      ...latestInvoice,
      customerName: latestInvoice.customerName || latestInvoice.clientName || client.name,
      items: latestInvoice.items || []
    } : {
      invoiceNo: '',
      date: client.convertedDate || client.createdAt || new Date().toISOString().split('T')[0],
      dueDate: '',
      companyName: client.companyName,
      customerName: client.name,
      phone: client.phone,
      email: client.email,
      state: client.state,
      gstin: client.gstin,
      isGst,
      isInterState,
      taxType: isGst ? 'GST' : 'Non-GST',
      subtotal: taxableVal,
      cgstAmount,
      sgstAmount,
      igstAmount,
      taxAmount: totalTax,
      totalAmount: grandTotal,
      paidAmount: totalReceived,
      dueAmount: effectiveOutstanding,
      items: rawProjectValue > 0 ? [
        {
          sac: '998314',
          description: `${(client.activeProducts || []).join(', ') || client.projectName || 'Software implementation'} (${Number(client.branches || client.totalBranches) || 0} branches)`,
          qty: 1,
          rate: taxableVal,
          amount: taxableVal
        }
      ] : []
    };
    const didPrint = generateInvoicePDF(invoicePayload, {
      ...settings,
      invoiceTerms: customTerms
    }, { print: shouldPrint });
    if (shouldPrint && !didPrint) {
      showToast?.({ title: 'Print window blocked', message: 'The invoice PDF was downloaded. Allow pop-ups to print it directly.', type: 'error' });
    }
  };

  const handleReprintReceipt = (rcp) => {
    const receiptPayload = {
      ...rcp,
      receiptNo: rcp.receiptNo,
      date: rcp.date || rcp.createdAt?.slice(0, 10),
      customerName: rcp.customerName || client.name,
      companyName: rcp.companyName || client.companyName,
      phone: rcp.phone || client.phone,
      email: rcp.email || client.email,
      mode: rcp.mode,
      referenceNo: rcp.referenceNo,
      amount: rcp.amount,
      settlementCategory: rcp.settlementCategory || rcp.description,
      remainingBalance: rcp.remainingBalance ?? rcp.balanceAfter
    };
    generateReceiptPDF(receiptPayload, settings);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Header */}
        <div className="bg-[#155da8] border-b-2 border-orange-500 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-xs font-bold text-teal-300 bg-teal-900/80 px-2.5 py-0.5 rounded-lg border border-teal-400/30">
                  {client.customerId}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  isGst ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-slate-950'
                }`}>
                  {isGst ? 'Tax Invoice (GST)' : 'Bill of Supply (Non-GST)'}
                </span>
              </div>
              <h3 className="font-bold text-sm sm:text-base mt-0.5">{client.companyName}</h3>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleDownloadFullInvoice}
              disabled={!latestInvoice}
              className="inline-flex items-center space-x-1.5 bg-teal-600 hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-50 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition"
              title={latestInvoice ? 'Download saved invoice PDF' : 'No invoice has been saved for this customer'}
            >
              <Download className="w-4 h-4" />
              <span>Download Invoice PDF</span>
            </button>
            <button
              onClick={() => handleDownloadFullInvoice(true)}
              className="inline-flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl transition hidden sm:inline-flex"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
            <button
              onClick={onClose}
              className="text-white/70 hover:text-white p-1.5 hover:bg-white/10 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* GST vs Non-GST Toggle Toolbar */}
        <div className="bg-slate-100 border-b border-slate-200 px-6 py-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-3">
            <span className="font-bold text-slate-700 uppercase text-[10px] tracking-wider">Invoice Tax Option:</span>
            <div className="flex items-center bg-white p-1 rounded-xl border border-slate-300 shadow-2xs">
              <button
                type="button"
                onClick={() => setTaxMode('GST')}
                disabled={!latestInvoice}
                className={`px-3 py-1 rounded-lg font-bold text-xs transition flex items-center space-x-1.5 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isGst ? 'bg-teal-700 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Percent className="w-3.5 h-3.5" />
                <span>GST Tax Invoice (18%)</span>
              </button>
              <button
                type="button"
                onClick={() => setTaxMode('NON_GST')}
                disabled={!latestInvoice}
                className={`px-3 py-1 rounded-lg font-bold text-xs transition flex items-center space-x-1.5 disabled:cursor-not-allowed disabled:opacity-50 ${
                  !isGst ? 'bg-amber-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Non-GST / Bill of Supply</span>
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-[11px] text-slate-500">
            <span>Jurisdiction: <strong className="text-slate-800 font-semibold">{state}</strong></span>
            <span>•</span>
            <span>Taxation: <strong className="text-teal-800 font-semibold">{latestInvoice ? (isGst ? (isInterState ? 'IGST (18%)' : 'CGST (9%) + SGST (9%)') : 'Non-GST') : 'Not set (no saved invoice)'}</strong></span>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-xs text-slate-700 bg-slate-50/50">
          {/* Commercial Milestone Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">{clientInvoices.length ? 'Recorded Invoice Value' : 'Customer Contract Value'}</span>
              <div className="text-xl font-extrabold text-slate-900 mt-1 font-mono">
                ₹{grandTotal.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">{(Array.isArray(client.activeProducts) ? client.activeProducts : [client.activeProducts].filter(Boolean)).join(', ') || 'No software assigned'}</div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-emerald-600">Advance Cleared</span>
              <div className="text-xl font-extrabold text-emerald-700 mt-1 font-mono">
                ₹{advanceAmount.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-emerald-600 mt-0.5 font-semibold">First Milestone Received</div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-blue-600">Subsequent Paid</span>
              <div className="text-xl font-extrabold text-blue-700 mt-1 font-mono">
                ₹{milestoneAmount.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-blue-600 mt-0.5 font-semibold">UAT & Architecture</div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-rose-500">Remaining Balance</span>
              <div className="text-xl font-extrabold text-rose-600 mt-1 font-mono">
                ₹{effectiveOutstanding.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-rose-500 mt-0.5 font-semibold">Pending Settlement</div>
            </div>
          </div>

          {/* Amount in Words */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Invoiced Amount in Words:</span>
              <p className="font-bold text-xs text-slate-900 italic mt-0.5">{amountWords}</p>
            </div>
            <div className="text-[11px] font-mono font-bold text-teal-800 bg-teal-50 px-3 py-1.5 rounded-xl border border-teal-200">
              Payment Terms: {latestInvoice?.paymentTerms || settings?.paymentTerms || '-'}
            </div>
          </div>

          {/* HSN/SAC Breakdown Table when GST is active */}
          {isGst ? (
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Statutory GST & SAC Tax Distribution (Rule 46 Compliance):
              </span>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs border border-slate-200 rounded-lg">
                  <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-2 border-r border-slate-200">HSN/SAC</th>
                      <th className="p-2 border-r border-slate-200 text-right">Taxable Value</th>
                      {!isInterState ? (
                        <>
                          <th className="p-2 border-r border-slate-200">CGST (9%)</th>
                          <th className="p-2 border-r border-slate-200 text-right">CGST Amt (₹)</th>
                          <th className="p-2 border-r border-slate-200">SGST (9%)</th>
                          <th className="p-2 border-r border-slate-200 text-right">SGST Amt (₹)</th>
                        </>
                      ) : (
                        <>
                          <th className="p-2 border-r border-slate-200">IGST (18%)</th>
                          <th className="p-2 border-r border-slate-200 text-right">IGST Amt (₹)</th>
                        </>
                      )}
                      <th className="p-2 text-right">Total Tax (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    <tr>
                      <td className="p-2 border-r border-slate-200 font-semibold">998314</td>
                      <td className="p-2 border-r border-slate-200 text-right">₹{taxableVal.toLocaleString('en-IN')}</td>
                      {!isInterState ? (
                        <>
                          <td className="p-2 border-r border-slate-200">9%</td>
                          <td className="p-2 border-r border-slate-200 text-right">₹{cgstAmount.toLocaleString('en-IN')}</td>
                          <td className="p-2 border-r border-slate-200">9%</td>
                          <td className="p-2 border-r border-slate-200 text-right">₹{sgstAmount.toLocaleString('en-IN')}</td>
                        </>
                      ) : (
                        <>
                          <td className="p-2 border-r border-slate-200">18%</td>
                          <td className="p-2 border-r border-slate-200 text-right">₹{igstAmount.toLocaleString('en-IN')}</td>
                        </>
                      )}
                      <td className="p-2 text-right font-bold text-teal-900">₹{totalTax.toLocaleString('en-IN')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-3 text-amber-900 text-xs">
              <strong>Bill of Supply:</strong> Composition / Non-GST Supply. Net invoice amount without tax breakup.
            </div>
          )}

          {/* Chronological Payment Ledger & Reprint Receipt */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center space-x-2">
                {/* <Receipt className="w-4 h-4 text-teal-600" /> */}
                <h4 className="font-bold text-xs text-slate-900">Chronological Payment Ledger & Official Receipts</h4>
              </div>
              <span className="text-[10px] text-slate-400">Click reprint icon to download verified receipt</span>
            </div>

            <div className="divide-y divide-slate-100">
              {clientReceipts.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">No payment receipts are recorded for this customer yet.</div>
              ) : clientReceipts.map((rcp, idx) => (
                <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-mono font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                        {rcp.receiptNo}
                      </span>
                      <strong className="text-slate-900">{rcp.description}</strong>
                      <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded">
                        ✓ {rcp.status}
                      </span>
                    </div>
                    <div className="text-slate-500 text-[11px] mt-1">
                      Date: <span className="font-mono">{rcp.date || rcp.createdAt?.slice(0, 10) || '-'}</span>
                      {rcp.createdAt && <> • Time: <span className="font-mono">{new Date(rcp.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></>}
                      {' '}• Mode: <span className="font-semibold text-slate-700">{rcp.mode || '-'}</span> • Ref: <span className="font-mono">{rcp.referenceNo || '-'}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 sm:justify-end">
                    <div className="text-right">
                      <span className="text-sm font-extrabold text-emerald-700 font-mono block">
                        ₹{(Number(rcp.amount) || 0).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Bal After: ₹{(Number(rcp.balanceAfter) || 0).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <button
                      onClick={() => handleReprintReceipt(rcp)}
                      className="inline-flex items-center space-x-1 bg-[#155da8] hover:bg-[#104b89] text-white px-3 py-1.5 rounded-lg border border-[#155da8] text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2"
                      title="Reprint verified PDF payment receipt"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Reprint Receipt</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic Invoice Terms from Settings */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold text-slate-900 flex items-center space-x-1.5">
                {/* <ShieldCheck className="w-4 h-4 text-teal-600" /> */}
                <span>Invoice Payment Terms & Remittance (From Settings):</span>
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setIsEditingTerms(!isEditingTerms)}
                  className="text-[11px] text-teal-700 hover:text-teal-900 font-semibold flex items-center space-x-1"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>{isEditingTerms ? 'Done' : 'Customize for Client'}</span>
                </button>
                {isEditingTerms && (
                  <button
                    type="button"
                    onClick={() => setCustomTerms(defaultInvoiceTerms)}
                    className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center space-x-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {isEditingTerms ? (
              <textarea
                value={customTerms}
                onChange={(e) => setCustomTerms(e.target.value)}
                rows={6}
                className="w-full p-3 rounded-xl border border-teal-300 focus:outline-none focus:ring-1 focus:ring-teal-500 text-xs font-mono text-slate-800 bg-slate-50/50 leading-relaxed"
              />
            ) : (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-[11px] text-slate-600 whitespace-pre-line leading-relaxed font-sans">
                {customTerms}
              </div>
            )}
          </div>

          {/* Official Bank Account Remittance Box */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 text-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900">Official Company Bank Account (For Invoice Settlement)</span>
              {!isEditingBank ? (
                canEditBankDetails && (
                <button type="button" onClick={() => setIsEditingBank(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#155da8] transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700">
                  <Edit2 className="h-3.5 w-3.5" /> Edit bank details
                </button>
                )
              ) : (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => {
                    setBankForm({
                      bankName: settings?.bankName || '',
                      accountName: settings?.accountName || settings?.companyName || '',
                      accountNumber: settings?.accountNumber || settings?.accountNo || '',
                      ifscCode: settings?.ifscCode || '',
                      branch: settings?.branch || '',
                      upiId: settings?.upiId || ''
                    });
                    setIsEditingBank(false);
                  }} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-white">Cancel</button>
                  <button type="button" onClick={saveBankDetails} className="rounded-lg bg-[#155da8] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#104b89]">Save details</button>
                </div>
              )}
            </div>

            {isEditingBank ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  ['bankName', 'Bank name'],
                  ['accountName', 'Beneficiary name'],
                  ['accountNumber', 'Account number'],
                  ['ifscCode', 'IFSC code'],
                  ['branch', 'Branch'],
                  ['upiId', 'Corporate UPI ID']
                ].map(([field, label]) => (
                  <label key={field} className="space-y-1 text-[11px] font-semibold text-slate-600">
                    <span>{label}</span>
                    <input
                      value={bankForm[field] || ''}
                      onChange={event => setBankForm(previous => ({ ...previous, [field]: field === 'ifscCode' ? event.target.value.toUpperCase() : event.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none transition focus:border-[#155da8] focus:ring-2 focus:ring-blue-100"
                    />
                  </label>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-[11px] text-slate-700 font-mono">
                <div>Bank: <strong className="text-slate-900">{settings.bankName || '-'}</strong></div>
                <div>Account No: <strong className="text-[#155da8] font-bold">{settings.accountNumber || settings.accountNo || '-'}</strong></div>
                <div>IFSC Code: <strong className="text-slate-900">{settings.ifscCode || '-'}</strong></div>
                <div>Branch: <strong className="text-slate-900">{settings.branch || '-'}</strong></div>
                <div>Corporate UPI: <strong className="text-orange-700">{settings.upiId || '-'}</strong></div>
                <div>Beneficiary: <strong className="text-slate-900">{settings.accountName || settings.companyName || '-'}</strong></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const InvoiceModal = ClientInvoiceModal;
export default ClientInvoiceModal;
