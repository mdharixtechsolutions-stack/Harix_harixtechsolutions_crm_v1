import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Briefcase, 
  FileText, 
  Receipt, 
  PlusCircle, 
  Download, 
  Printer, 
  CreditCard, 
  Search, 
  Eye, 
  CheckCircle,
  X
} from 'lucide-react';
import { generateQuotationPDF, generateInvoicePDF, generateReceiptPDF } from '../../utils/pdfGenerator';
import { ReceiptModal } from '../Search/ReceiptModal';

export const SalesView = () => {
  const { 
    quotations = [], 
    invoices = [], 
    paymentReceipts = [], 
    receipts = [],
    addQuotation, 
    addInvoice, 
    settings = {}, 
    customers = [], 
    productList = [], 
    currentUser = {} 
  } = useApp();

  const safeQuotations = Array.isArray(quotations) ? quotations : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeReceipts = Array.isArray(paymentReceipts) ? paymentReceipts : (Array.isArray(receipts) ? receipts : []);
  const safeProducts = Array.isArray(productList) ? productList : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];

  const [activeTab, setActiveTab] = useState('quotations'); // quotations, invoices, receipts
  const [selectedCustomerForReceipt, setSelectedCustomerForReceipt] = useState(null);
  
  // New Quote Form Modal State
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [quoteForm, setQuoteForm] = useState({
    companyName: '',
    customerName: '',
    phone: '',
    email: '',
    productName: '',
    amount: '',
    taxRate: '18',
    notes: 'Includes 1 year free maintenance, unlimited user licenses, and training.'
  });

  const handleCreateQuote = (e) => {
    e.preventDefault();
    const amount = Number(quoteForm.amount) || 0;
    const taxRate = Number(quoteForm.taxRate) || 18;
    const taxAmount = Math.round((amount * taxRate) / 100);
    const totalAmount = amount + taxAmount;

    const newQuote = addQuotation({
      companyName: quoteForm.companyName,
      customerName: quoteForm.customerName,
      phone: quoteForm.phone,
      email: quoteForm.email,
      items: [
        {
          description: `${quoteForm.productName} - Full Implementation & License`,
          quantity: 1,
          unitPrice: amount,
          totalPrice: amount
        }
      ],
      subTotal: amount,
      taxAmount,
      totalAmount,
      status: 'Sent',
      notes: quoteForm.notes
    });

    alert(`Quotation ${newQuote.quotationNo} created successfully!`);
    setIsQuoteModalOpen(false);
  };

  const handleDownloadQuote = (quote) => {
    generateQuotationPDF(quote, settings);
  };

  const handleDownloadInvoice = (invoice) => {
    generateInvoicePDF(invoice, settings);
  };

  const handleDownloadReceipt = (receipt) => {
    generateReceiptPDF(receipt, settings);
  };

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* Header with Sub-tabs */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('quotations')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'quotations'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Quotations ({safeQuotations.length})
          </button>
          <button
            onClick={() => setActiveTab('invoices')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'invoices'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Tax Invoices ({safeInvoices.length})
          </button>
          <button
            onClick={() => setActiveTab('receipts')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'receipts'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Payment Receipts ({safeReceipts.length})
          </button>
        </div>

        {activeTab === 'quotations' && (
          <button
            onClick={() => setIsQuoteModalOpen(true)}
            className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-md shadow-blue-600/20 transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create Quotation</span>
          </button>
        )}
      </div>

      {/* 1. QUOTATIONS */}
      {activeTab === 'quotations' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="p-3.5">Quote # / Date</th>
                  <th className="p-3.5">Company & Contact</th>
                  <th className="p-3.5">Valid Until</th>
                  <th className="p-3.5 text-right">Total Amount (₹)</th>
                  <th className="p-3.5 text-center">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {safeQuotations.map(q => (
                  <tr key={q.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-blue-600">{q.quotationNo}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{q.date}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-bold text-slate-900">{q.companyName}</div>
                      <div className="text-slate-500">{q.customerName} • {q.phone}</div>
                    </td>
                    <td className="p-3.5 text-slate-600">{q.validUntil}</td>
                    <td className="p-3.5 text-right font-bold text-emerald-600 text-sm">
                      ₹{(q.totalAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3.5 text-center">
                      <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                        {q.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => handleDownloadQuote(q)}
                        className="inline-flex items-center space-x-1 bg-slate-100 hover:bg-blue-50 text-blue-700 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-slate-200 hover:border-blue-300 transition"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. INVOICES */}
      {activeTab === 'invoices' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="p-3.5">Invoice # / Date</th>
                  <th className="p-3.5">Company Name</th>
                  <th className="p-3.5 text-right">Total (₹)</th>
                  <th className="p-3.5 text-right">Paid (₹)</th>
                  <th className="p-3.5 text-right">Due (₹)</th>
                  <th className="p-3.5 text-center">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {safeInvoices.map(inv => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-blue-600">{inv.invoiceNo}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{inv.date}</div>
                    </td>
                    <td className="p-3.5 font-bold text-slate-900">{inv.companyName}</td>
                    <td className="p-3.5 text-right font-semibold text-slate-800">
                      ₹{(inv.totalAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3.5 text-right font-semibold text-emerald-600">
                      ₹{(inv.paidAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3.5 text-right font-bold text-rose-600">
                      ₹{(inv.dueAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3.5 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' :
                        inv.status === 'Partially Paid' ? 'bg-amber-100 text-amber-800' :
                        'bg-rose-100 text-rose-800'
                      }`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => handleDownloadInvoice(inv)}
                        className="inline-flex items-center space-x-1 bg-slate-100 hover:bg-blue-50 text-blue-700 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-slate-200 hover:border-blue-300 transition"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Tax PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. RECEIPTS */}
      {activeTab === 'receipts' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="p-3.5">Receipt # / Date</th>
                  <th className="p-3.5">Company Name</th>
                  <th className="p-3.5">Payment Mode</th>
                  <th className="p-3.5">Ref / UTR #</th>
                  <th className="p-3.5 text-right">Amount (₹)</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {safeReceipts.map(rec => (
                  <tr key={rec.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-emerald-600">{rec.receiptNo}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{rec.date}</div>
                    </td>
                    <td className="p-3.5 font-bold text-slate-900">{rec.companyName}</td>
                    <td className="p-3.5 text-slate-600">{rec.mode}</td>
                    <td className="p-3.5 font-mono text-slate-400">{rec.referenceNo || '-'}</td>
                    <td className="p-3.5 text-right font-bold text-emerald-600 text-sm">
                      ₹{(rec.amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => handleDownloadReceipt(rec)}
                        className="inline-flex items-center space-x-1 bg-slate-100 hover:bg-emerald-50 text-emerald-700 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-slate-200 hover:border-emerald-300 transition"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Receipt PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Quote Modal */}
      {isQuoteModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-blue-600 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <h3 className="font-bold text-sm">Generate Software Quotation</h3>
              </div>
              <button 
                onClick={() => setIsQuoteModalOpen(false)}
                className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateQuote} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Company / Organization *</label>
                  <input
                    type="text"
                    value={quoteForm.companyName}
                    onChange={(e) => setQuoteForm({ ...quoteForm, companyName: e.target.value })}
                    required
                    placeholder="e.g. Apex Diagnostics"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Person Name *</label>
                  <input
                    type="text"
                    value={quoteForm.customerName}
                    onChange={(e) => setQuoteForm({ ...quoteForm, customerName: e.target.value })}
                    required
                    placeholder="e.g. Dr. Rajesh"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    type="text"
                    value={quoteForm.phone}
                    onChange={(e) => setQuoteForm({ ...quoteForm, phone: e.target.value })}
                    required
                    placeholder="+91 98400 12345"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={quoteForm.email}
                    onChange={(e) => setQuoteForm({ ...quoteForm, email: e.target.value })}
                    placeholder="rep@client.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Software Package *</label>
                  <select
                    value={quoteForm.productName}
                    required
                    onChange={(e) => setQuoteForm({ ...quoteForm, productName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white outline-none"
                  >
                    <option value="" disabled>{productList.length ? 'Select a product' : 'No products in catalog yet'}</option>
                    {productList.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Base Price (₹) *</label>
                  <input
                    type="number"
                    value={quoteForm.amount}
                    required
                    onChange={(e) => setQuoteForm({ ...quoteForm, amount: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none font-bold text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Terms & Scope Notes</label>
                <textarea
                  value={quoteForm.notes}
                  onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsQuoteModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
                >
                  Generate & Save Quotation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
