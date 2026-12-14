import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { 
  Search, 
  Eye, 
  UserPlus, 
  Edit3, 
  FileText, 
  CheckCircle2, 
  Phone, 
  Building2, 
  Clock, 
  X, 
  Sparkles, 
  Inbox, 
  ArrowRight,
  User,
  Mail,
  MapPin,
  Calendar,
  MessageCircle,
  LayoutGrid,
  List,
  Check,
  AlertCircle,
  TrendingUp,
  Tag,
  DollarSign,
  MoreVertical,
  Trash2,
  Upload,
  Download,
} from 'lucide-react';
import { EnquiryDetailModal } from '../Enquiry/EnquiryDetailModal';
import { EditEnquiryModal } from '../Enquiry/EditEnquiryModal';
import { QuotationPDFModal } from '../Quotation/QuotationPDFModal';
import { WhatsAppMessageModal } from '../WhatsApp/WhatsAppMessageModal';
import { exportToExcel } from '../../utils/exportUtils';
import * as XLSX from 'xlsx';

export const SearchEnquiryView = ({ onMakeClient }) => {
  const { enquiries = [], addEnquiry, deleteEnquiry, showToast } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const viewMode = 'table';
  const [tableActionMenu, setTableActionMenu] = useState(null);
  const [selectedEnquiryForView, setSelectedEnquiryForView] = useState(null);
  const [selectedEnquiryForEdit, setSelectedEnquiryForEdit] = useState(null);
  const [selectedEnquiryForQuote, setSelectedEnquiryForQuote] = useState(null);
  const [selectedEnquiryForWhatsApp, setSelectedEnquiryForWhatsApp] = useState(null);
  const [isImporting, setIsImporting] = useState(false);

  const inputRef = useRef(null);
  const importInputRef = useRef(null);

  // Auto-focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const safeEnquiries = Array.isArray(enquiries) ? enquiries : [];
  const query = searchTerm.trim().toLowerCase();
  const hasTypedQuery = query.length > 0;
  const hasDateFilter = Boolean(dateFrom || dateTo);
  const hasActiveFilters = hasTypedQuery || hasDateFilter;
  const toInputDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Filter matching enquiries dynamically on input
  const filteredEnquiries = useMemo(() => {
    return safeEnquiries.filter(e => {
      const rawDate = e.date || e.createdAt || e.created_at || '';
      const enquiryDate = /^\d{4}-\d{2}-\d{2}/.test(String(rawDate)) ? String(rawDate).slice(0, 10) : '';
      if ((dateFrom && (!enquiryDate || enquiryDate < dateFrom)) || (dateTo && (!enquiryDate || enquiryDate > dateTo))) return false;
      if (!hasTypedQuery) return true;
      const matchNo = (e.enquiryNo || '').toLowerCase().includes(query);
      const matchCompany = (e.companyName || '').toLowerCase().includes(query);
      const matchCustomer = (e.customerName || '').toLowerCase().includes(query);
      const matchPhone = (e.phone || '').replace(/\s+/g, '').includes(query.replace(/\s+/g, ''));
      const matchEmail = (e.email || '').toLowerCase().includes(query);
      const matchProduct = (e.interestedProduct || '').toLowerCase().includes(query);
      const matchStatus = (e.status || '').toLowerCase().includes(query);
      const matchSource = (e.source || '').toLowerCase().includes(query);
      return matchNo || matchCompany || matchCustomer || matchPhone || matchEmail || matchProduct || matchStatus || matchSource;
    });
  }, [safeEnquiries, query, hasTypedQuery, dateFrom, dateTo]);

  const handleMakeClient = (enquiry) => {
    if (!enquiry) return;
    if (!onMakeClient) {
      showToast?.({ title: 'Conversion unavailable', message: 'Open the CRM workspace to finalize this deal.', type: 'warning' });
      return;
    }
    onMakeClient(enquiry);
  };

  const handleDeleteEnquiry = async (enquiry) => {
    const company = enquiry.companyName || enquiry.enquiryNo || 'this enquiry';
    if (!window.confirm(`Permanently delete ${company}? This action cannot be undone.`)) return;
    try {
      await deleteEnquiry(enquiry.id);
      showToast?.({ title: 'Enquiry deleted', message: `${company} was removed from the database.`, type: 'success' });
    } catch (error) {
      showToast?.({ title: 'Enquiry not deleted', message: error?.message || 'Could not remove this enquiry.', type: 'error' });
    }
  };

  const handleExportEnquiries = () => {
    const records = hasActiveFilters ? filteredEnquiries : safeEnquiries;
    if (!records.length) {
      showToast?.({ title: 'Nothing to export', message: 'No enquiries match the current filters.', type: 'warning' });
      return;
    }
    exportToExcel(records.map(enquiry => ({
      'Enquiry ID': enquiry.enquiryNo || '',
      'Date': enquiry.date || '',
      'Company': enquiry.companyName || '',
      'Contact Person': enquiry.customerName || '',
      'Phone': enquiry.phone || '',
      'Email': enquiry.email || '',
      'Product': enquiry.projectName || enquiry.interestedProduct || '',
      'Quote Amount': enquiry.quoteAmount || enquiry.quotationValue || enquiry.budget || '',
      'Next Follow-Up Date': enquiry.nextFollowUpDate || '',
      'Status': enquiry.status || 'New',
      'Source': enquiry.source || '',
      'Assigned To': enquiry.assignedToName || enquiry.assignedTo || ''
    })), 'Search_Enquiries');
  };

  const handleDownloadImportTemplate = () => {
    const headers = [
      'Enquiry ID', 'Date', 'Company', 'Contact Person', 'Phone', 'Email', 'Product',
      'Quote Amount', 'Status', 'Source', 'Assigned To', 'State', 'District', 'Area',
      'Next Follow-Up Date', 'Notes'
    ];
    const worksheet = XLSX.utils.aoa_to_sheet([headers]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Enquiries');
    XLSX.writeFile(workbook, 'Harix_Enquiry_Import_Template.xlsx');
  };

  const handleImportEnquiries = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!firstSheet) throw new Error('The selected file has no worksheet.');
      const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: '', raw: false });
      if (rows.length > 500) throw new Error('Import up to 500 enquiries at a time.');

      const normalizeHeader = value => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const existingEnquiryNos = new Set(safeEnquiries.map(item => String(item.enquiryNo || '').trim().toLowerCase()).filter(Boolean));
      const importedEnquiryNos = new Set();
      let imported = 0;
      let skipped = 0;
      for (const row of rows) {
        const values = Object.fromEntries(Object.entries(row).map(([key, value]) => [normalizeHeader(key), value]));
        const getValue = (...keys) => {
          for (const key of keys) {
            const value = values[normalizeHeader(key)];
            if (value !== undefined && String(value).trim()) return String(value).trim();
          }
          return '';
        };
        const companyName = getValue('Company', 'Company Name', 'Client', 'Organization');
        const customerName = getValue('Contact Person', 'Customer Name', 'Contact Name', 'Name');
        const phone = getValue('Phone', 'Mobile', 'Mobile Number', 'Phone Number');
        const enquiryNo = getValue('Enquiry ID', 'Enquiry No', 'Enquiry Number');
        if (!companyName || !customerName || !phone) {
          skipped += 1;
          continue;
        }
        const normalizedEnquiryNo = enquiryNo.toLowerCase();
        if (normalizedEnquiryNo && (existingEnquiryNos.has(normalizedEnquiryNo) || importedEnquiryNos.has(normalizedEnquiryNo))) {
          skipped += 1;
          continue;
        }
        const dateValue = getValue('Date', 'Enquiry Date');
        const dateMatch = dateValue.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
        const normalizedDate = /^\d{4}-\d{2}-\d{2}$/.test(dateValue)
          ? dateValue
          : dateMatch
            ? `${dateMatch[3]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[1].padStart(2, '0')}`
            : '';
        const quoteAmountText = getValue('Quote Amount', 'Quotation Value', 'Budget').replace(/[^\d.-]/g, '');
        const quoteAmount = Number(quoteAmountText) || 0;
        const result = await addEnquiry({
          enquiryNo,
          date: normalizedDate,
          companyName,
          customerName,
          phone,
          email: getValue('Email', 'Email Address'),
          projectName: getValue('Product', 'Project Name', 'Interested Product'),
          interestedProduct: getValue('Product', 'Project Name', 'Interested Product'),
          quotationValue: quoteAmount,
          budget: quoteAmount,
          status: getValue('Status') || 'New',
          leadSource: getValue('Source', 'Lead Source') || 'Direct Website',
          assignedToName: getValue('Assigned To', 'Assigned To Name'),
          state: getValue('State'),
          district: getValue('District', 'City'),
          area: getValue('Area', 'Locality'),
          nextFollowUpDate: getValue('Next Follow-Up Date', 'Next Follow Up Date'),
          notes: getValue('Notes', 'Remarks')
        });
        if (result) {
          imported += 1;
          if (normalizedEnquiryNo) importedEnquiryNos.add(normalizedEnquiryNo);
        } else {
          skipped += 1;
        }
      }
      showToast?.({
        title: imported ? 'Enquiry import complete' : 'No enquiries imported',
        message: `${imported} imported${skipped ? `, ${skipped} skipped (missing required fields, duplicate IDs, or save errors)` : ''}.`,
        type: imported ? 'success' : 'warning'
      });
    } catch (error) {
      showToast?.({ title: 'Import failed', message: error?.message || 'Choose a valid Excel or CSV file and try again.', type: 'error' });
    } finally {
      setIsImporting(false);
      event.target.value = '';
    }
  };

  const handleQuoteClick = (enquiry) => {
    setSelectedEnquiryForQuote({
      ...enquiry,
      quotationNo: `HTS-QT-${new Date().getFullYear()}-${enquiry.enquiryNo?.replace(/[^0-9]/g, '') || String(Date.now()).slice(-4)}`,
      date: new Date().toISOString().split('T')[0],
      clientName: enquiry.customerName || enquiry.name,
      companyName: enquiry.companyName,
      phone: enquiry.phone,
      email: enquiry.email,
      state: enquiry.state || 'Tamil Nadu',
      district: enquiry.district || 'Chennai',
      projectName: enquiry.interestedProduct || 'Harix Cloud ERP Suite',
      pricing: enquiry.quoteAmount || 85000,
      quoteAmount: enquiry.quoteAmount || 85000
    });
  };

  return (
    <div className="w-full px-4 sm:px-6 py-2 space-y-4 pb-12">

      {/* Main Search Bar Container */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-6 transition duration-200">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
          <div className="flex items-center space-x-3">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Search Enquiry
              </h1>
              <p className="text-xs text-slate-500">
                Instant lookup by ENQ ID, Company Name, Contact Person, Mobile, or Product
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="px-2.5 py-1 bg-slate-50 border border-slate-200/80 rounded-lg font-mono">
              Total Enquiries: {safeEnquiries.length}
            </span>
            <button type="button" onClick={handleExportEnquiries} title={hasActiveFilters ? 'Export matching enquiries' : 'Export all enquiries'} className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 font-semibold text-orange-700 transition hover:bg-orange-100">
              <FileText className="h-3.5 w-3.5" /> Export to Excel
            </button>
            <button type="button" onClick={handleDownloadImportTemplate} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-600 transition hover:bg-slate-50">
              <Download className="h-3.5 w-3.5" /> Template
            </button>
            <button type="button" onClick={() => importInputRef.current?.click()} disabled={isImporting} className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600 bg-blue-600 px-2.5 py-1.5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">
              <Upload className="h-3.5 w-3.5" /> {isImporting ? 'Importing…' : 'Import Excel / CSV'}
            </button>
            <input ref={importInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleImportEnquiries} className="hidden" aria-label="Import enquiries from Excel or CSV" />
          </div>
        </div>

        {/* Search Input Box */}
        <div className="relative mt-2">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
            <Search className="w-5 h-5 text-blue-600" />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search company, contact, mobile, or product..."
            className="w-full pl-12 pr-12 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition outline-none"
          />
          {searchTerm && (
            <button
              onClick={() => {
                setSearchTerm('');
                inputRef.current?.focus();
              }}
              className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600 transition"
              title="Clear search"
            >
              <div className="p-1 rounded-full hover:bg-slate-200 text-slate-500">
                <X className="w-4 h-4" />
              </div>
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500"><Calendar className="h-3.5 w-3.5" /> Enquiry date</span>
          <button type="button" onClick={() => { setDateFrom(''); setDateTo(''); }} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${!hasDateFilter ? 'border-orange-300 bg-orange-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700'}`}>All</button>
          <button type="button" onClick={() => { const today = toInputDate(new Date()); setDateFrom(today); setDateTo(today); }} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${dateFrom === toInputDate(new Date()) && dateTo === toInputDate(new Date()) ? 'border-orange-300 bg-orange-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700'}`}>Today</button>
          <button type="button" onClick={() => { const now = new Date(); const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); setDateFrom(toInputDate(start)); setDateTo(toInputDate(now)); }} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${(() => { const now = new Date(); const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); return dateFrom === toInputDate(start) && dateTo === toInputDate(now); })() ? 'border-orange-300 bg-orange-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700'}`}>This Week</button>
          <button type="button" onClick={() => { const now = new Date(); setDateFrom(toInputDate(new Date(now.getFullYear(), now.getMonth(), 1))); setDateTo(toInputDate(now)); }} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${dateFrom === toInputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)) && dateTo === toInputDate(new Date()) ? 'border-orange-300 bg-orange-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700'}`}>This month</button>
          <label className="flex items-center gap-1 text-xs text-slate-500">From<input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500" /></label>
          <label className="flex items-center gap-1 text-xs text-slate-500">To<input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500" /></label>
          {hasDateFilter && <button type="button" onClick={() => { setDateFrom(''); setDateTo(''); }} className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50">Clear dates</button>}
          {hasDateFilter && <span className="text-xs text-slate-500">{filteredEnquiries.length} match{filteredEnquiries.length === 1 ? '' : 'es'}</span>}
        </div>
      </div>

      {/* ZERO-STATE (When no query is typed) */}
      {!hasActiveFilters && safeEnquiries.length === 0 && (
        <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-12 text-center shadow-xs flex flex-col items-center justify-center space-y-4">
          <div className="w-20 h-20 rounded-3xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-inner">
            <Inbox className="w-10 h-10 stroke-[1.5]" />
          </div>
          <div className="max-w-md space-y-1">
            <h3 className="text-base font-bold text-slate-800">
              Ready to Search Enquiries
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Start typing an Enquiry Number, Company Name, Contact Representative, or Mobile Phone number in the search bar above to instantly view live matching records.
            </p>
          </div>

        
        </div>
      )}

      {/* RESULTS DISPLAY (When query is present) */}
      {(hasTypedQuery || hasDateFilter || safeEnquiries.length > 0) && (
        <div className="space-y-3">
          {/* No results match state */}
          {filteredEnquiries.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-xs space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 mx-auto flex items-center justify-center">
                <AlertCircle className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                {hasActiveFilters ? 'No enquiries match the current search and date filters' : 'No enquiries are available yet'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                No lead records matched your search query. Please double-check spelling, try fewer characters, or search by mobile number.
              </p>
              <div className="pt-2">
                <button
                  onClick={() => { setSearchTerm(''); setDateFrom(''); setDateTo(''); }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          ) : viewMode === 'grid' ? (
            /* GRID VIEW */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mt-6">
              {filteredEnquiries.map((enq) => {
                const statusColor = 
                  enq.status === 'Converted' ? 'text-emerald-700 bg-emerald-50 border-emerald-200' :
                  enq.status === 'Hot' ? 'text-rose-700 bg-rose-50 border-rose-200' :
                  enq.status === 'Qualified' ? 'text-blue-700 bg-blue-50 border-blue-200' :
                  enq.status === 'In Pipeline' ? 'text-amber-700 bg-amber-50 border-amber-200' :
                  'text-slate-700 bg-slate-50 border-slate-200';

                return (
                  <div 
                    key={enq.id || enq.enquiryNo}
                    className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between space-y-4 hover:border-blue-300 group"
                  >
                    {/* Top Row: Enquiry ID, Status & Date */}
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                            {enq.enquiryNo || 'ENQ-NEW'}
                          </span>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${statusColor}`}>
                          {enq.status || 'New'}
                        </span>
                      </div>

                      {/* Company Name & Lead Contact */}
                      <h3 className="font-bold text-base text-slate-900 group-hover:text-blue-600 transition line-clamp-1">
                        {enq.companyName || 'Enterprise Lead'}
                      </h3>
                      <div className="flex items-center space-x-1.5 text-xs text-slate-600 mt-1">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-medium truncate">{enq.customerName || 'Contact Person'}</span>
                        {enq.designation && (
                          <span className="text-slate-400 text-[11px]">({enq.designation})</span>
                        )}
                      </div>
                    </div>

                    {/* Metadata Specs */}
                    <div className="space-y-1.5 py-2.5 px-3 bg-slate-50/80 rounded-2xl border border-slate-100 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 text-[11px]">Product:</span>
                        <span className="font-semibold text-slate-800 truncate max-w-[180px] text-right">
                          {enq.interestedProduct || 'Software ERP'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 text-[11px]">Phone:</span>
                        <a 
                          href={`tel:${enq.phone}`} 
                          className="font-mono font-medium text-slate-700 hover:text-blue-600 transition"
                        >
                          {enq.phone || '-'}
                        </a>
                      </div>
                      {enq.quoteAmount ? (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 text-[11px]">Quote Value:</span>
                          <span className="font-bold text-emerald-600 font-mono">
                            ₹{Number(enq.quoteAmount).toLocaleString('en-IN')}
                          </span>
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-200/50">
                        <span>Source: {enq.source || 'Direct'}</span>
                        <span>Date: {enq.date || 'Recent'}</span>
                      </div>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="pt-1 flex flex-wrap items-center gap-1.5 border-t border-slate-100">
                      {/* [View] Action */}
                      <button
                        onClick={() => setSelectedEnquiryForView(enq)}
                        className="flex-1 min-w-[70px] inline-flex items-center justify-center space-x-1 px-2.5 py-1.5 bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-xs font-semibold rounded-xl transition border border-transparent hover:border-blue-200"
                        title="View Full Enquiry Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>

                      {/* [Make Client] Action */}
                      {enq.status !== 'Converted' ? (
                        <button
                          onClick={() => handleMakeClient(enq)}
                          className="flex-1 min-w-[95px] inline-flex items-center justify-center space-x-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white text-xs font-bold rounded-xl transition border border-emerald-200 hover:border-emerald-600"
                          title="Convert to Active Customer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Make Client</span>
                        </button>
                      ) : (
                        <span className="flex-1 min-w-[85px] inline-flex items-center justify-center space-x-1 px-2 py-1.5 bg-emerald-50 text-emerald-700 text-[11px] font-bold rounded-xl border border-emerald-200">
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>Client Active</span>
                        </span>
                      )}

                      {/* [Edit] Action */}
                      <button
                        onClick={() => setSelectedEnquiryForEdit(enq)}
                        className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-xl transition border border-transparent hover:border-amber-200"
                        title="Edit Enquiry"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      {/* [Quote] Action */}
                      <button
                        onClick={() => handleQuoteClick(enq)}
                        className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl transition border border-transparent hover:border-indigo-200"
                        title="Generate / Download Quotation PDF"
                      >
                        <FileText className="w-4 h-4" />
                      </button>

                      {/* [WhatsApp] Action */}
                      <button
                        onClick={() => setSelectedEnquiryForWhatsApp(enq)}
                        className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl transition border border-transparent hover:border-emerald-200"
                        title="Send WhatsApp Follow-up Message"
                      >
                        <MessageCircle className="w-4 h-4 text-emerald-600" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* TABLE VIEW */
            <div className="min-w-0 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="w-full overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[1240px] text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3 px-4">ENQ ID</th>
                      <th className="py-3 px-4">Enquiry Date</th>
                      <th className="py-3 px-4">Company Name</th>
                      <th className="py-3 px-4">Contact Person</th>
                      <th className="py-3 px-4">Mobile Number</th>
                      <th className="py-3 px-4">Interested Product</th>
                      <th className="py-3 px-4">Quote (₹)</th>
                      <th className="py-3 px-4 whitespace-nowrap">Next Follow-Up</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEnquiries.map((enq) => (
                      <tr key={enq.id || enq.enquiryNo} className="hover:bg-blue-50/40 transition">
                        <td className="py-3 px-4 font-mono font-bold text-blue-600">
                          {enq.enquiryNo || 'ENQ-NEW'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono text-slate-600">
                          {String(enq.date || enq.createdAt || enq.created_at || '-').slice(0, 10)}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {enq.companyName || 'Enterprise Lead'}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {enq.customerName || 'Representative'}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {enq.phone || '-'}
                        </td>
                        <td className="py-3 px-4 text-slate-800 font-medium">
                          {enq.interestedProduct || '-'}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-emerald-600">
                          {enq.quoteAmount ? `₹${Number(enq.quoteAmount).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono text-slate-600">
                          {String(enq.nextFollowUpDate || '-').slice(0, 10)}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                            enq.status === 'Converted' ? 'text-emerald-700 bg-emerald-50 border-emerald-200' :
                            enq.status === 'Hot' ? 'text-rose-700 bg-rose-50 border-rose-200' :
                            'text-slate-700 bg-slate-50 border-slate-200'
                          }`}>
                            {enq.status || 'New'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={(event) => {
                              const actionId = enq.id || enq.enquiryNo || enq.companyName;
                              if (tableActionMenu?.id === actionId) { setTableActionMenu(null); return; }
                              const rect = event.currentTarget.getBoundingClientRect();
                              const menuHeight = enq.status === 'Converted' ? 196 : 232;
                              const top = rect.bottom + menuHeight + 8 <= window.innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - menuHeight - 4);
                              const left = Math.max(8, Math.min(rect.right - 184, window.innerWidth - 192));
                              setTableActionMenu({ id: actionId, enquiry: enq, top, left });
                            }}
                            aria-label={`Actions for ${enq.enquiryNo || enq.companyName}`}
                            aria-haspopup="menu"
                            aria-expanded={tableActionMenu?.id === (enq.id || enq.enquiryNo || enq.companyName)}
                            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
                          >
                            <MoreVertical className="h-4 w-4" />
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
      )}

      {tableActionMenu && createPortal(
        <>
          <button type="button" aria-label="Close actions menu" className="fixed inset-0 z-[90] cursor-default" onClick={() => setTableActionMenu(null)} />
          <div role="menu" className="fixed z-[91] w-44 rounded-lg border border-slate-200 bg-white p-1 text-left shadow-xl" style={{ top: tableActionMenu.top, left: tableActionMenu.left }}>
            <button role="menuitem" onClick={() => { setSelectedEnquiryForView(tableActionMenu.enquiry); setTableActionMenu(null); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-700"><Eye className="h-3.5 w-3.5" /> View details</button>
            <button role="menuitem" onClick={() => { setSelectedEnquiryForEdit(tableActionMenu.enquiry); setTableActionMenu(null); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /> Edit enquiry</button>
            <button role="menuitem" onClick={() => { handleQuoteClick(tableActionMenu.enquiry); setTableActionMenu(null); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-700"><FileText className="h-3.5 w-3.5" /> Generate quote</button>
            <button role="menuitem" onClick={() => { setSelectedEnquiryForWhatsApp(tableActionMenu.enquiry); setTableActionMenu(null); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-700"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp follow-up</button>
            {tableActionMenu.enquiry.status !== 'Converted' && <button role="menuitem" onClick={() => { handleMakeClient(tableActionMenu.enquiry); setTableActionMenu(null); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"><UserPlus className="h-3.5 w-3.5" /> Make client</button>}
            <button role="menuitem" onClick={() => { const enquiry = tableActionMenu.enquiry; setTableActionMenu(null); handleDeleteEnquiry(enquiry); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /> Delete enquiry</button>
          </div>
        </>,
        document.body
      )}

      {/* --- MODAL 1: VIEW ENQUIRY DETAILS MODAL --- */}
      <EnquiryDetailModal
        isOpen={!!selectedEnquiryForView}
        onClose={() => setSelectedEnquiryForView(null)}
        enquiry={selectedEnquiryForView}
        onMakeClient={(enq) => {
          handleMakeClient(enq);
          setSelectedEnquiryForView(null);
        }}
        onQuote={(enq) => {
          handleQuoteClick(enq);
          setSelectedEnquiryForView(null);
        }}
      />

      {/* --- MODAL 2: EDIT ENQUIRY MODAL --- */}
      <EditEnquiryModal
        isOpen={!!selectedEnquiryForEdit}
        onClose={() => setSelectedEnquiryForEdit(null)}
        enquiry={selectedEnquiryForEdit}
        onMakeClient={handleMakeClient}
      />

      {/* --- MODAL 3: QUOTATION MODAL --- */}
      <QuotationPDFModal
        isOpen={!!selectedEnquiryForQuote}
        onClose={() => setSelectedEnquiryForQuote(null)}
        quotationData={selectedEnquiryForQuote}
      />

      {/* --- MODAL 4: WHATSAPP CLOUD API MODAL --- */}
      <WhatsAppMessageModal
        isOpen={!!selectedEnquiryForWhatsApp}
        onClose={() => setSelectedEnquiryForWhatsApp(null)}
        recipient={selectedEnquiryForWhatsApp ? {
          ...selectedEnquiryForWhatsApp,
          name: selectedEnquiryForWhatsApp.customerName,
          companyName: selectedEnquiryForWhatsApp.companyName,
          phone: selectedEnquiryForWhatsApp.phone,
          projectName: selectedEnquiryForWhatsApp.interestedProduct,
          quotationValue: selectedEnquiryForWhatsApp.quoteAmount,
          enquiryNo: selectedEnquiryForWhatsApp.enquiryNo,
          recordId: selectedEnquiryForWhatsApp.id,
          recordType: 'enquiry'
        } : {}}
        recordType="enquiry"
      />
    </div>
  );
};

export default SearchEnquiryView;
