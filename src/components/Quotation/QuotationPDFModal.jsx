import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { useApp } from '../../context/AppContext';
import harixLogo from '../../../assets/pdf_logo.png';
import { 
  X, 
  Download,
  Printer, 
  CheckCircle, 
  DollarSign, 
  Calendar, 
  Phone, 
  Mail,
  MapPin,
  ExternalLink,
  Percent,
  Edit2,
  RotateCcw
} from 'lucide-react';
import { numberToWords } from '../../utils/numberToWords';

export const QuotationPDFModal = ({ isOpen, onClose, quotationData, onRecordAdvance }) => {
  const { settings = {} } = useApp();

  const defaultQuoteTerms = settings?.quotationTerms || `1. Commercial Validity: This proposal is valid for 30 calendar days from the date of issuance.
2. Payment Milestone Schedule: 40% Advance on PO signoff, 40% upon UAT milestone delivery, 20% on final Go-Live deployment.
3. Annual Maintenance Contract (AMC): 1st Year Platinum AMC complimentary with 24x7 SLA support, emergency patch updates, and automated cloud backup.
4. Server & Infrastructure: Cloud hosting on high-performance isolated VPC; client responsible for third-party SMS/WhatsApp gateway charges.
5. Intellectual Property: Source code and bespoke configuration will be licensed to the client upon full milestone settlement.`;

  // Form / Tax mode state: [GST Invoice / Quote] vs [Non-GST / Bill of Supply]
  const [taxMode, setTaxMode] = useState('GST'); // 'GST' or 'NON_GST'
  const [customTerms, setCustomTerms] = useState(defaultQuoteTerms);
  const [isEditingTerms, setIsEditingTerms] = useState(false);
  const [isEditingBankDetails, setIsEditingBankDetails] = useState(false);
  const [bankDetails, setBankDetails] = useState({
    bankName: settings.bankName || 'HDFC Bank Ltd',
    accountNumber: settings.accountNumber || settings.accountNo || '50200088991122',
    ifscCode: settings.ifscCode || 'HDFC0001234',
    branch: settings.branch || 'OMR IT Corridor Branch, Chennai',
    upiId: settings.upiId || 'harixtech@hdfcbank',
    accountName: settings.accountName || settings.companyName || 'Harix Tech Solutions Private Limited'
  });

  // Sync customTerms when settings change or quotation opens
  React.useEffect(() => {
    if (settings?.quotationTerms) {
      setCustomTerms(settings.quotationTerms);
    }
  }, [settings?.quotationTerms, isOpen]);

  React.useEffect(() => {
    setBankDetails({
      bankName: settings.bankName || 'HDFC Bank Ltd',
      accountNumber: settings.accountNumber || settings.accountNo || '50200088991122',
      ifscCode: settings.ifscCode || 'HDFC0001234',
      branch: settings.branch || 'OMR IT Corridor Branch, Chennai',
      upiId: settings.upiId || 'harixtech@hdfcbank',
      accountName: settings.accountName || settings.companyName || 'Harix Tech Solutions Private Limited'
    });
    setIsEditingBankDetails(false);
  }, [settings.bankName, settings.accountNumber, settings.accountNo, settings.ifscCode, settings.branch, settings.upiId, settings.accountName, settings.companyName, isOpen]);

  if (!isOpen || !quotationData) return null;

  const isGst = taxMode === 'GST';

  const quoteNo = quotationData.quotationNo || quotationData.quoteNo || `HTS-QT-${new Date().getFullYear()}-${String(quotationData.id || '001').slice(-3)}`;
  const dateStr = quotationData.date || new Date().toISOString().split('T')[0];
  const companyName = quotationData.companyName || 'Valued Enterprise Client';
  const customerName = quotationData.customerName || quotationData.clientName || 'Authorized Representative';
  const phone = quotationData.phone || '+91 98400 00000';
  const email = quotationData.email || 'client@enterprise.in';
  const state = quotationData.state || 'Tamil Nadu';
  const district = quotationData.district || 'Chennai';
  const productName = quotationData.projectName || quotationData.interestedProduct || quotationData.productName || 'Harix Enterprise Software Suite';
  
  const branches = Number(quotationData.totalBranches) || 1;
  const rawValue = Number(quotationData.quotationValue || quotationData.budget || quotationData.subTotal || quotationData.amount) || 180000;
  
  // Inter-state check (Tamil Nadu is intra-state for Harix Tech Solutions)
  const isInterState = state.toLowerCase() !== 'tamil nadu';

  // Calculations
  const subtotal = rawValue;
  const amcValue = Number(quotationData.amcValue) || Math.round(subtotal * 0.15);

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
  let totalTax = 0;
  let grandTotal = subtotal;

  if (isGst) {
    if (isInterState) {
      igstAmount = Math.round((subtotal * 18) / 100);
      totalTax = igstAmount;
    } else {
      cgstAmount = Math.round((subtotal * 9) / 100);
      sgstAmount = Math.round((subtotal * 9) / 100);
      totalTax = cgstAmount + sgstAmount;
    }
    grandTotal = subtotal + totalTax;
  }

  const amountWords = numberToWords(grandTotal);

  const handleDownload = async () => {
    const paper = document.querySelector('#quotation-print-root .quotation-paper');
    if (!paper) return;

    const exportRoot = document.createElement('div');
    const exportPaper = paper.cloneNode(true);
    const exportId = `quotation-export-${Date.now()}`;
    exportRoot.id = exportId;
    Object.assign(exportRoot.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      width: '748px',
      background: '#ffffff',
      opacity: '0',
      pointerEvents: 'none',
      zIndex: '-1'
    });
    exportPaper.querySelectorAll('.quotation-no-print').forEach(element => element.remove());
    Object.assign(exportPaper.style, {
      width: '100%',
      maxWidth: 'none',
      margin: '0',
      padding: '0',
      overflow: 'visible',
      border: '0',
      borderRadius: '0',
      boxShadow: 'none',
      fontSize: '10px',
      lineHeight: '1.2'
    });
    exportPaper.querySelectorAll('.quotation-print-logo').forEach(image => {
      Object.assign(image.style, { width: '75.6px', height: '75.6px', flex: '0 0 75.6px', padding: '4px' });
    });
    exportPaper.querySelectorAll('textarea').forEach(textarea => {
      const text = document.createElement('div');
      text.className = 'whitespace-pre-wrap text-slate-700 text-xs leading-relaxed';
      text.textContent = textarea.value;
      textarea.replaceWith(text);
    });
    exportPaper.querySelectorAll('input').forEach(input => {
      const text = document.createElement('span');
      text.className = 'font-mono text-slate-800';
      text.textContent = input.value;
      input.replaceWith(text);
    });
    exportRoot.appendChild(exportPaper);
    document.body.appendChild(exportRoot);

    try {
      const canvas = await html2canvas(exportRoot, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        onclone: clonedDocument => {
          clonedDocument.documentElement.style.fontSize = '12px';
          const clonedRoot = clonedDocument.getElementById(exportId);
          if (clonedRoot) {
            clonedRoot.style.opacity = '1';
            clonedRoot.style.zIndex = '1';
          }
        }
      });
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      const margin = 6;
      const fitScale = Math.min((210 - margin * 2) / canvas.width, (297 - margin * 2) / canvas.height);
      const width = canvas.width * fitScale;
      const height = canvas.height * fitScale;
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (210 - width) / 2, (297 - height) / 2, width, height, undefined, 'FAST');
      pdf.save(`${quoteNo}.pdf`);
    } catch (error) {
      console.error('[Quotation PDF] Could not render the print layout:', error);
      window.print();
    } finally {
      exportRoot.remove();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return createPortal((
    <div className="quotation-modal-shell fixed inset-0 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 animate-in fade-in duration-200">
      <div className="quotation-modal-content bg-white w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Header Bar */}
        <div className="quotation-screen-header bg-[#1768bc] border-b-2 border-[#f39a0d] text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center">
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-xs font-bold text-white bg-white/15 px-2 py-0.5 rounded-lg border border-white/25">
                  {quoteNo}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  isGst ? 'bg-[#f39a0d] text-[#0a2552]' : 'bg-white text-[#0a2552]'
                }`}>
                  {isGst ? 'GST Active (18%)' : 'Non-GST / Bill of Supply'}
                </span>
              </div>
              <h3 className="font-bold text-sm sm:text-base mt-0.5">
                {isGst ? 'Tax Quotation & Commercial Proposal' : 'Commercial Proposal / Bill of Supply'}
              </h3>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2">
            {onRecordAdvance && (
              <button
                type="button"
                onClick={() => onRecordAdvance(quotationData)}
                className="inline-flex items-center space-x-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                title="Record a client advance and continue to client setup"
              >
                <DollarSign className="h-4 w-4" />
                <span>Record Advance</span>
              </button>
            )}
            <button
              onClick={handleDownload}
              className="inline-flex items-center space-x-1.5 bg-[#f39a0d] hover:bg-[#e58c00] text-[#0a2552] text-xs font-bold px-3.5 py-2 rounded-xl transition"
              title="Download Branded PDF Document"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl transition hidden sm:inline-flex"
              title="Print Document"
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
        <div className="quotation-screen-toolbar bg-[#f2f7fd] border-b border-[#d8e4f2] px-6 py-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-3">
            <span className="font-bold text-slate-700 uppercase text-[10px] tracking-wider">Document Scheme:</span>
            <div className="flex items-center bg-white p-1 rounded-xl border border-slate-300 shadow-2xs">
              <button
                type="button"
                onClick={() => setTaxMode('GST')}
                className={`px-3 py-1 rounded-lg font-bold text-xs transition flex items-center space-x-1.5 ${
                  isGst ? 'bg-[#0a2552] text-white' : 'text-slate-600 hover:text-[#0a2552]'
                }`}
              >
                <Percent className="w-3.5 h-3.5" />
                <span>GST Quotation (18%)</span>
              </button>
              <button
                type="button"
                onClick={() => setTaxMode('NON_GST')}
                className={`px-3 py-1 rounded-lg font-bold text-xs transition flex items-center space-x-1.5 ${
                  !isGst ? 'bg-[#f39a0d] text-[#0a2552]' : 'text-slate-600 hover:text-[#0a2552]'
                }`}
              >
                <span>Non-GST / Bill of Supply</span>
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-[11px] text-slate-500">
            <span>State: <strong className="text-slate-800 font-semibold">{state}</strong></span>
            <span>•</span>
            <span>Taxation: <strong className="text-blue-700 font-semibold">{isGst ? (isInterState ? 'IGST (18% Inter-State)' : 'CGST (9%) + SGST (9%)') : 'Net Pricing (0% Tax)'}</strong></span>
          </div>
        </div>

        {/* Scrollable Document Preview Sheet */}
        <div id="quotation-print-root" className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs text-slate-700 bg-slate-50/50">
          <div className="quotation-paper bg-white rounded-2xl border border-[#d8e4f2] p-6 space-y-5">
            {/* Header Details */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200 gap-4">
              <div className="flex items-start gap-3">
                <img src={harixLogo} alt="Harix Tech logo" className="quotation-print-logo w-14 h-14 shrink-0 rounded-xl border border-[#d8e4f2] bg-white p-1 object-contain" />
                <div className="min-w-0">
                <div className="flex items-center space-x-2 text-[#0a2552] font-extrabold text-base sm:text-lg">
                  <span>{settings.companyName || 'Harix Tech Solutions Pvt. Ltd.'}</span>
                </div>
                <p className="text-[11px] text-slate-500 font-medium">{settings.tagline || 'Enterprise Software Engineering & Cloud Ecosystem'}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {settings.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045'}
                </p>
                <div className="flex items-center space-x-3 text-[10px] text-slate-500 mt-1 font-mono">
                  <span>GSTIN: <strong className="text-slate-800">{settings.gstin || '33AABCH1234F1Z5'}</strong></span>
                  <span>•</span>
                  <span>Phone: {settings.phone || '+91 98400 12345'}</span>
                  <span>•</span>
                  <span>Web: {settings.website || 'https://harixtech.com'}</span>
                </div>
                </div>
              </div>

              <div className="text-right sm:text-right bg-[#f2f7fd] p-3 rounded-2xl border border-[#d8e4f2] min-w-[190px]">
                <span className="text-[10px] font-bold text-[#0a2552] uppercase tracking-wider block">
                  {isGst ? 'Tax Quotation' : 'Bill of Supply'}
                </span>
                <span className="font-mono text-sm font-extrabold text-[#1768bc] block">{quoteNo}</span>
                <span className="text-[11px] text-slate-500">Date: {dateStr}</span>
                <span className="text-[10px] text-emerald-700 block font-semibold mt-0.5">Valid for 30 Calendar Days</span>
              </div>
            </div>

            {/* Client Bill-To */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Proposal Prepared For:</span>
                <h4 className="font-bold text-sm text-slate-900">{companyName}</h4>
                <p className="text-xs text-slate-600 mt-0.5">Attn: <strong>{customerName}</strong></p>
                <p className="text-xs text-slate-500">Phone: {phone} • Email: {email}</p>
              </div>
              <div className="sm:text-right">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Deployment Location:</span>
                <p className="text-xs font-semibold text-slate-800">{district}, {state}</p>
                <p className="text-xs text-slate-500">Total Managed Branches: <strong>{branches} Location(s)</strong></p>
                <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 bg-blue-100 text-blue-800 rounded">
                  Deliverable: {productName}
                </span>
              </div>
            </div>

            {/* Scope of Deliverables Table */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0a2552] text-white font-bold border-b-2 border-[#f39a0d]">
                    <th className="p-3 w-10 text-center">#</th>
                    <th className="p-3 w-20 text-center">SAC/HSN</th>
                    <th className="p-3">Scope of Deliverables & Engineering Specifications</th>
                    <th className="p-3 text-center w-16">Qty</th>
                    <th className="p-3 text-right w-28">Unit Rate (₹)</th>
                    <th className="p-3 text-right w-32">Taxable Value (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="hover:bg-slate-50/60 transition">
                    <td className="p-3 text-center text-slate-400 font-mono">1</td>
                    <td className="p-3 text-center font-mono font-semibold text-slate-600">998314</td>
                    <td className="p-3">
                      <strong className="text-slate-900 block font-semibold">{productName} Core License & Cloud Deployment</strong>
                      <span className="text-[11px] text-slate-500">
                        Multi-branch synchronized deployment, database architecture, user RBAC licensing for {branches} branch(es).
                      </span>
                    </td>
                    <td className="p-3 text-center font-mono">{branches}</td>
                    <td className="p-3 text-right font-mono">₹{Math.round(subtotal / branches).toLocaleString('en-IN')}</td>
                    <td className="p-3 text-right font-mono font-semibold text-slate-800">₹{subtotal.toLocaleString('en-IN')}</td>
                  </tr>

                  <tr className="hover:bg-slate-50/60 transition">
                    <td className="p-3 text-center text-slate-400 font-mono">2</td>
                    <td className="p-3 text-center font-mono font-semibold text-slate-600">998713</td>
                    <td className="p-3">
                      <strong className="text-slate-900 block font-semibold">Comprehensive 1-Year Platinum AMC Support</strong>
                      <span className="text-[11px] text-slate-500">
                        24x7 SLA support desk, monthly security patches, automated off-site cloud backups and technical audit.
                      </span>
                    </td>
                    <td className="p-3 text-center font-mono">1</td>
                    <td className="p-3 text-right font-mono">₹{amcValue.toLocaleString('en-IN')}</td>
                    <td className="p-3 text-right font-mono font-semibold text-slate-800">
                      <span className="line-through text-slate-400 mr-1.5 font-normal">₹{amcValue.toLocaleString('en-IN')}</span>
                      <span className="text-emerald-700 font-bold">Complimentary (1st Year)</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* HSN / SAC GST Breakdown Table (When GST is selected) */}
            {isGst ? (
              <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  GST Tax Split & SAC Analysis (18% Statutory Rate):
                </span>
                <div className="overflow-x-auto">
                  <table className="w-full text-center text-[11px] border border-slate-200 bg-white rounded-lg">
                    <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="p-1.5 border-r border-slate-200">HSN/SAC</th>
                        <th className="p-1.5 border-r border-slate-200 text-right">Taxable Value</th>
                        {!isInterState ? (
                          <>
                            <th className="p-1.5 border-r border-slate-200">CGST Rate</th>
                            <th className="p-1.5 border-r border-slate-200 text-right">CGST (₹)</th>
                            <th className="p-1.5 border-r border-slate-200">SGST Rate</th>
                            <th className="p-1.5 border-r border-slate-200 text-right">SGST (₹)</th>
                          </>
                        ) : (
                          <>
                            <th className="p-1.5 border-r border-slate-200">IGST Rate</th>
                            <th className="p-1.5 border-r border-slate-200 text-right">IGST (₹)</th>
                          </>
                        )}
                        <th className="p-1.5 text-right">Total Tax (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      <tr>
                        <td className="p-2 border-r border-slate-200">998314</td>
                        <td className="p-2 border-r border-slate-200 text-right">₹{subtotal.toLocaleString('en-IN')}</td>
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
                        <td className="p-2 text-right font-bold text-blue-900">₹{totalTax.toLocaleString('en-IN')}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-3 text-amber-900 text-xs">
                <strong>Non-GST / Bill of Supply:</strong> No GST tax collected on this commercial quotation under applicable composition / non-taxable scheme.
              </div>
            )}

            {/* Pricing Summary & Amount in Words */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              {/* Amount in Words */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Amount in Words:</span>
                <p className="font-bold text-xs text-slate-900 italic font-sans leading-relaxed">
                  {amountWords}
                </p>
                <p className="text-[10px] text-slate-400 pt-1">
                  Subject to standard milestone approval and acceptance signoff.
                </p>
              </div>

              {/* Totals Table */}
              <div className="bg-blue-50/60 p-4 rounded-2xl border border-blue-200/80 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Taxable Subtotal:</span>
                  <span className="font-mono font-semibold">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                {isGst && (
                  <>
                    {!isInterState ? (
                      <>
                        <div className="flex justify-between text-slate-600">
                          <span>CGST (9% Central):</span>
                          <span className="font-mono">₹{cgstAmount.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>SGST (9% Tamil Nadu):</span>
                          <span className="font-mono">₹{sgstAmount.toLocaleString('en-IN')}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-slate-600">
                        <span>IGST (18% Inter-State):</span>
                        <span className="font-mono">₹{igstAmount.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                  </>
                )}
                <div className="pt-2 border-t border-blue-200 flex justify-between items-center text-sm">
                  <strong className="text-blue-950 font-bold">Total Proposal Value:</strong>
                  <strong className="text-blue-700 font-extrabold font-mono text-base">
                    ₹{grandTotal.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
            </div>

            {/* Dynamic Terms & Conditions from Settings */}
            <div className="border-t border-slate-200 pt-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center space-x-1.5">
                  <span>Terms & Conditions (Dynamically Pulled from Settings):</span>
                </span>
                <div className="quotation-no-print flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingTerms(!isEditingTerms)}
                    className="text-[11px] text-blue-600 hover:text-blue-800 font-semibold flex items-center space-x-1"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>{isEditingTerms ? 'Done Editing' : 'Customize for Client'}</span>
                  </button>
                  {isEditingTerms && (
                    <button
                      type="button"
                      onClick={() => setCustomTerms(defaultQuoteTerms)}
                      className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center space-x-1"
                      title="Reset to default settings terms"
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
                  className="w-full p-3 rounded-xl border border-blue-300 focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs font-mono text-slate-800 bg-slate-50/50 leading-relaxed"
                />
              ) : (
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 text-[11px] text-slate-600 whitespace-pre-line leading-relaxed font-sans">
                  {customTerms}
                </div>
              )}
            </div>

            {/* Official Bank Remittance Box */}
            <div className="quotation-bank-details bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900 flex items-center space-x-1.5">
                  <span>Official Corporate Bank Account (For Quotation Advances):</span>
                </span>
                <div className="quotation-no-print flex items-center gap-2">
                  <button type="button" onClick={() => setIsEditingBankDetails(value => !value)} className="text-[11px] text-blue-700 hover:text-blue-900 font-semibold flex items-center gap-1">
                    <Edit2 className="w-3 h-3" />
                    <span>{isEditingBankDetails ? 'Done Editing' : 'Customize for Client'}</span>
                  </button>
                  {isEditingBankDetails && (
                    <button type="button" onClick={() => setBankDetails({
                      bankName: settings.bankName || 'HDFC Bank Ltd',
                      accountNumber: settings.accountNumber || settings.accountNo || '50200088991122',
                      ifscCode: settings.ifscCode || 'HDFC0001234',
                      branch: settings.branch || 'OMR IT Corridor Branch, Chennai',
                      upiId: settings.upiId || 'harixtech@hdfcbank',
                      accountName: settings.accountName || settings.companyName || 'Harix Tech Solutions Private Limited'
                    })} className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1">
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>
              </div>
              {isEditingBankDetails ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  {[
                    ['bankName', 'Bank'],
                    ['accountNumber', 'Account Number'],
                    ['ifscCode', 'IFSC Code'],
                    ['branch', 'Branch'],
                    ['upiId', 'Corporate UPI'],
                    ['accountName', 'Beneficiary']
                  ].map(([key, label]) => (
                    <label key={key} className="block text-[10px] font-semibold text-slate-700">
                      {label}
                      <input
                        type="text"
                        value={bankDetails[key]}
                        onChange={event => setBankDetails(current => ({ ...current, [key]: event.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[11px] font-mono text-slate-800 outline-none focus:border-blue-500"
                      />
                    </label>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700 font-mono pt-1">
                  <div>Bank: <strong className="text-slate-900">{bankDetails.bankName}</strong></div>
                  <div>Account No: <strong className="text-blue-900 font-bold">{bankDetails.accountNumber}</strong></div>
                  <div>IFSC Code: <strong className="text-slate-900">{bankDetails.ifscCode}</strong></div>
                  <div>Branch: <strong className="text-slate-900">{bankDetails.branch}</strong></div>
                  <div>Corporate UPI: <strong className="text-blue-700">{bankDetails.upiId}</strong></div>
                  <div>Beneficiary: <strong className="text-slate-900">{bankDetails.accountName}</strong></div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  ), document.body);
};

export const QuotationModal = QuotationPDFModal;
export default QuotationPDFModal;
