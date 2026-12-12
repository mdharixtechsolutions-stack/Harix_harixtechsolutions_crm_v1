import React, { useEffect, useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  PlusCircle, 
  Search, 
  Eye, 
  Edit3, 
  Trash2, 
  UserCheck, 
  Filter, 
  Phone, 
  Mail, 
  Building2, 
  Calendar, 
  Clock, 
  Sparkles, 
  FileText, 
  MessageSquare, 
  MessageCircle,
  User, 
  CheckCircle2, 
  ArrowRight, 
  Download, 
  AlertCircle,
  LayoutGrid,
  List,
  MoreVertical
} from 'lucide-react';
import { EnquiryDetailModal } from './EnquiryDetailModal';
import { EditEnquiryModal } from './EditEnquiryModal';
import { NewEnquiryModal } from './NewEnquiryModal';
import { InteractionHistoryModal } from './InteractionHistoryModal';
import { ClientContactModal } from './ClientContactModal';
import { QuotationPDFModal } from '../Quotation/QuotationPDFModal';
import { WhatsAppMessageModal } from '../WhatsApp/WhatsAppMessageModal';
import { INDIAN_STATES_AND_DISTRICTS } from '../../data/indianLocations';
import { DateRangeFilterBar } from '../Common/DateRangeFilterBar';
import { exportToCSV, exportBrandedPDF } from '../../utils/exportUtils';
import { filterByDateRange } from '../../utils/exportUtils';
import { getIndiaDateString } from '../../utils/dateUtils';
import activeLeadImage from '../../../assets/Lead_directory/lead-active.png';
import followUpLeadImage from '../../../assets/Lead_directory/lead-followup.png';
import convertedLeadImage from '../../../assets/Lead_directory/lead-converted.png';
import lostLeadImage from '../../../assets/Lead_directory/lead-lost.png';

const normalizeDateKey = value => {
  const text = String(value || '').trim();
  const iso = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const local = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  return local ? `${local[3]}-${local[2].padStart(2, '0')}-${local[1].padStart(2, '0')}` : '';
};

export const EnquiryView = ({ onOpenNewModal, onOpenQuoteModal, onMakeClient }) => {
  const { 
    enquiries = [], 
    deleteEnquiry, 
    updateEnquiry, 
    updateLeadStatus, 
    activeSubTab, 
    productList = [], 
    catalogProducts = [],
    employees = [], 
    currentUser = {}, 
    addEnquiry,
    navigateTo,
    settings = {},
    showToast
  } = useApp();

  const safeEnquiries = Array.isArray(enquiries) ? enquiries : [];
  const safeProducts = Array.isArray(productList) ? productList : [];
  const safeEmployees = Array.isArray(employees) ? employees : [];

  const [searchTerm, setSearchTerm] = useState('');
  const [today, setToday] = useState(() => getIndiaDateString());
  const [statusFilter, setStatusFilter] = useState('All');
  const [productFilter, setProductFilter] = useState('All');
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 1199px)').matches
      ? 'cards'
      : 'table'
  );

  useEffect(() => {
    const compactLayout = window.matchMedia('(max-width: 1199px)');
    const updateViewForScreen = (event) => setViewMode(event.matches ? 'cards' : 'table');

    compactLayout.addEventListener('change', updateViewForScreen);
    return () => compactLayout.removeEventListener('change', updateViewForScreen);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setToday(getIndiaDateString()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Date Range Filter States
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePreset, setDatePreset] = useState('all');
  const [todayFollowUpsOnly, setTodayFollowUpsOnly] = useState(false);

  // Modals state
  const [selectedEnquiryForView, setSelectedEnquiryForView] = useState(null);
  const [selectedEnquiryForEdit, setSelectedEnquiryForEdit] = useState(null);
  const [selectedEnquiryForInteractions, setSelectedEnquiryForInteractions] = useState(null);
  const [selectedEnquiryForContact, setSelectedEnquiryForContact] = useState(null);
  const [selectedEnquiryForQuote, setSelectedEnquiryForQuote] = useState(null);
  const [selectedEnquiryForWhatsApp, setSelectedEnquiryForWhatsApp] = useState(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [enquiryToDelete, setEnquiryToDelete] = useState(null);
  const [openActionMenuId, setOpenActionMenuId] = useState(null);
  const currentInteractionEnquiry = selectedEnquiryForInteractions
    ? safeEnquiries.find(item => String(item.id) === String(selectedEnquiryForInteractions.id)) || selectedEnquiryForInteractions
    : null;

  // In-line Entry Form state (for 'enquiry-entry' subtab)
  const [entryForm, setEntryForm] = useState({
    companyName: '',
    customerName: '',
    phone: '',
    email: '',
    state: 'Tamil Nadu',
    district: 'Chennai',
    area: '',
    productCatalogId: '',
    nextFollowUpDate: getIndiaDateString(3),
    projectName: '',
    projectRemark: '',
    totalBranches: 1,
    quotationValue: '',
    amcValue: '',
    assignedToName: safeEmployees[0] ? safeEmployees[0].name : (currentUser?.name || 'Administrator')
  });

  const handleStateChange = (selectedState) => {
    const districts = INDIAN_STATES_AND_DISTRICTS[selectedState] || [];
    setEntryForm({
      ...entryForm,
      state: selectedState,
      district: districts[0] || ''
    });
  };

  const handleEntrySubmit = async (e) => {
    e.preventDefault();
    if (!entryForm.companyName.trim() || !entryForm.customerName.trim() || !entryForm.phone.trim()) {
      alert('Please fill in Company Name, Contact Person, and Mobile Phone.');
      return;
    }
    const selectedProduct = catalogProducts.find(product => product.id === entryForm.productCatalogId);
    if (!selectedProduct) {
      showToast?.({ title: 'Select a product', message: 'Choose an available product from the Master Catalog before saving.', type: 'error' });
      return;
    }
    const quotationVal = Number(entryForm.quotationValue) || Number(selectedProduct.basePrice) || 0;
    const selectedAmc = selectedProduct.defaultAmcType === 'amount'
      ? Number(selectedProduct.defaultAmc) || 0
      : Math.round(quotationVal * (Number(selectedProduct.defaultAmc) || 0) / 100);
    const amcVal = Number(entryForm.amcValue) || selectedAmc;

    const newEnq = await addEnquiry({
      ...entryForm,
      productCatalogId: selectedProduct.id,
      projectName: selectedProduct.productName,
      totalBranches: Number(entryForm.totalBranches) || 1,
      quotationValue: quotationVal,
      amcValue: amcVal,
      budget: quotationVal,
      interestedProduct: selectedProduct.productName,
      notes: entryForm.projectRemark,
      status: 'New'
    });

    // Auto open Instant Quotation PDF Modal
    if (newEnq) setSelectedEnquiryForQuote(newEnq);
  };

  // Convert to Client handler
  const handleMakeClient = (enquiry) => {
    if (!enquiry) return;
    onMakeClient?.(enquiry);
  };

  const confirmDelete = async () => {
    if (enquiryToDelete) {
      try {
        await deleteEnquiry(enquiryToDelete.id);
        setEnquiryToDelete(null);
      } catch (error) {
        showToast?.({ title: 'Delete failed', message: error?.message || 'Could not delete this enquiry.', type: 'error' });
      }
    }
  };

  const handleStatusChange = (enquiry, newStatus) => {
    if (newStatus === enquiry.status) return;
    if (updateLeadStatus) {
      updateLeadStatus(enquiry.id, newStatus, `Status updated to ${newStatus}`);
    } else {
      updateEnquiry(enquiry.id, { status: newStatus });
    }
  };

  const handleOpenNewEnquiry = () => {
    if (onOpenNewModal) {
      onOpenNewModal();
    } else {
      setIsNewModalOpen(true);
    }
  };

  const filteredEnquiries = useMemo(() => {
    const dateFiltered = todayFollowUpsOnly
      ? safeEnquiries.filter(enquiry => normalizeDateKey(enquiry.nextFollowUpDate) === today && !['Converted', 'Lost', 'Dropped'].includes(enquiry.status))
      : filterByDateRange(safeEnquiries, enquiry => enquiry.date || enquiry.createdAt, fromDate, toDate);
    return dateFiltered.filter(enq => {
      const matchesSearch = 
        (enq.enquiryNo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (enq.companyName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (enq.customerName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (enq.phone || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (enq.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (enq.projectName || enq.interestedProduct || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (enq.district || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'All' || enq.status === statusFilter;
      const matchesProduct = productFilter === 'All' || (enq.projectName === productFilter || enq.interestedProduct === productFilter);

      return matchesSearch && matchesStatus && matchesProduct;
    });
  }, [safeEnquiries, searchTerm, statusFilter, productFilter, fromDate, toDate, todayFollowUpsOnly, today]);

  const handleExportCSV = () => {
    const data = filteredEnquiries.map(e => ({
      'Enquiry No': e.enquiryNo || '',
      'Date': e.date || '',
      'Company Name': e.companyName || '',
      'Contact Person': e.customerName || '',
      'Phone': e.phone || '',
      'Email': e.email || '',
      'Product / Solution': e.projectName || e.interestedProduct || '',
      'State': e.state || '',
      'District': e.district || '',
      'Quotation Value (INR)': e.quotationValue || e.budget || 0,
      'AMC Value (INR)': e.amcValue || 0,
      'Follow-Up Due': e.nextFollowUpDate || '',
      'Status': e.status || 'New',
      'Assigned Rep': e.assignedToName || 'Admin'
    }));
    exportToCSV(data, 'Harix_CRM_Enquiries_Report');
  };

  const handleExportPDF = () => {
    const columns = ['Enquiry No', 'Date', 'Company Name', 'Contact Person', 'Phone', 'Product', 'Quote Val (INR)', 'Status'];
    const rows = filteredEnquiries.map(e => [
      e.enquiryNo || '-',
      e.date || '-',
      e.companyName || '-',
      e.customerName || '-',
      e.phone || '-',
      e.projectName || e.interestedProduct || '-',
      `Rs. ${(e.quotationValue || e.budget || 0).toLocaleString('en-IN')}`,
      e.status || 'New'
    ]);

    const totalVal = filteredEnquiries.reduce((s, e) => s + (Number(e.quotationValue) || Number(e.budget) || 0), 0);
    const dateRangeStr = fromDate && toDate ? `${fromDate} to ${toDate}` : fromDate ? `From ${fromDate}` : toDate ? `Up to ${toDate}` : 'All Time';

    exportBrandedPDF({
      title: 'CRM Lead & Enquiry Master Report',
      subtitle: `Enterprise Lead Pipeline & Commercial Proposals (${filteredEnquiries.length} Records)`,
      dateRangeText: dateRangeStr,
      columns,
      rows,
      summaryRows: [[
        `Total Filtered Records: ${filteredEnquiries.length} Leads`,
        `Total Valuation: Rs. ${totalVal.toLocaleString('en-IN')}`
      ]],
      summaryBox: true,
      fileName: 'Harix_CRM_Enquiries_Report',
      companyName: settings?.companyName,
      companyAddress: settings?.address
    });
  };

  // Screen view decided via activeSubTab (controlled strictly via Sidebar)
  const isEntryView = activeSubTab === 'enquiry-entry';
  const isFeedView = activeSubTab === 'enquiry-feed';
  const activeEnquiries = safeEnquiries.filter(e => e.status !== 'Converted' && e.status !== 'Lost');
  const todayFollowUps = safeEnquiries.filter(e => normalizeDateKey(e.nextFollowUpDate) === today && !['Converted', 'Lost', 'Dropped'].includes(e.status));
  const convertedEnquiries = safeEnquiries.filter(e => e.status === 'Converted');
  const lostEnquiries = safeEnquiries.filter(e => e.status === 'Lost' || e.status === 'Dropped');
  const convertedValue = convertedEnquiries.reduce((sum, e) => sum + (Number(e.quotationValue) || Number(e.budget) || 0), 0);
  const leadSummaryCards = [
    { label: 'Active Enquiries', value: activeEnquiries.length, suffix: 'Leads', detail: 'Active pipeline', image: activeLeadImage, tone: 'blue', onClick: () => { setTodayFollowUpsOnly(false); setStatusFilter('All'); } },
    { label: 'Today Follow-ups', value: todayFollowUps.length, suffix: '', detail: 'Action scheduled today', image: followUpLeadImage, tone: 'orange', onClick: () => {
      setTodayFollowUpsOnly(true);
      setSearchTerm('');
      setStatusFilter('All');
      setProductFilter('All');
      setFromDate('');
      setToDate('');
      setDatePreset('all');
    } },
    { label: 'Converted Leads', value: convertedEnquiries.length, suffix: 'Won', detail: `Revenue won: INR ${convertedValue.toLocaleString('en-IN')}`, image: convertedLeadImage, tone: 'blue', onClick: () => { setTodayFollowUpsOnly(false); setStatusFilter('Converted'); } },
    { label: 'Dropped / Lost', value: lostEnquiries.length, suffix: '', detail: 'Pipeline loss', image: lostLeadImage, tone: 'slate', onClick: () => { setTodayFollowUpsOnly(false); setStatusFilter('Lost'); } }
  ];

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'Converted':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'Lost':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      case 'Quotation Sent':
        return 'bg-indigo-100 text-indigo-800 border-indigo-300';
      case 'In Discussion':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'Demo Scheduled':
        return 'bg-cyan-100 text-cyan-800 border-cyan-300';
      default:
        return 'bg-blue-100 text-blue-800 border-blue-300';
    }
  };

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* 1. Header Banner */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 min-w-0">
        <div>
          <div className="flex items-center space-x-2 text-blue-600 text-xs font-semibold uppercase tracking-wider mb-1">
            {/* <Building2 className="w-4 h-4" /> */}
            <span>CRM & Lead Pipeline System</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {isEntryView ? 'New Lead & Enquiry Registration' : isFeedView ? 'CRM Interaction & Touchpoint Feed' : 'Lead Directory & Pipeline Tracker'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Client contact info, automatic commercial proposals, interaction logs, and pipeline conversion.
          </p>
        </div>

        {/* Visible Prominent "+ New Enquiry" Button */}
        <div className="flex items-center space-x-2">
          <button
            onClick={handleOpenNewEnquiry}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md hover:shadow-lg transition-all flex items-center space-x-2 active:scale-95"
            title="Open New CRM Lead / Enquiry Entry Modal"
          >
            <PlusCircle className="w-4 h-4 text-white" />
            <span>+ New Enquiry</span>
          </button>
        </div>
      </div>

      {/* Lead Directory KPI Summary */}
      {!isEntryView && !isFeedView && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {leadSummaryCards.map((card) => {
            const tone = {
              blue: { panel: 'bg-blue-50/80', divider: 'bg-blue-100', accent: 'text-blue-500' },
              orange: { panel: 'bg-orange-50/80', divider: 'bg-orange-100', accent: 'text-orange-500' },
              slate: { panel: 'bg-slate-100/80', divider: 'bg-slate-200', accent: 'text-slate-400' }
            }[card.tone];

            return (
              <button
                key={card.label}
                type="button"
                onClick={card.onClick}
                className="group relative min-h-[104px] overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-white via-white to-blue-50/70 p-3.5 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
                aria-label={`${card.label}: ${card.value} ${card.suffix}`}
              >
                <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-[72px] ${tone.panel}`} />
                <span aria-hidden="true" className={`absolute inset-y-0 left-[72px] w-px ${tone.divider}`} />
                <img src={card.image} alt="" aria-hidden="true" className="absolute left-1 top-1/2 z-10 h-16 w-16 -translate-y-1/2 object-contain" />
                <div className="relative z-10 pl-[72px]">
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-semibold text-slate-700">{card.label}</span>
                    <span className="mt-0.5 block text-xl font-bold leading-none tracking-tight text-slate-900">
                      {card.value}{card.suffix && <span className="ml-1 text-sm font-semibold">{card.suffix}</span>}
                    </span>
                    <span className={`mt-2 block truncate text-[9px] font-medium ${tone.accent}`}>{card.detail}</span>
                  </span>
                </div>
                <svg aria-hidden="true" viewBox="0 0 100 42" className={`absolute -bottom-0.5 -right-1 h-14 w-24 opacity-50 ${tone.accent}`}>
                  <path d="M0 38 C18 37 18 30 34 31 S55 28 66 18 S82 18 100 2" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              </button>
            );
          })}
        </div>
      )}
      {/* ========================================================
          VIEW A: NEW ENQUIRY ENTRY FORM (Sidebar Driven)
         ======================================================== */}
      {isEntryView && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">New Client Lead & Enquiry Entry</h2>
              <p className="text-xs text-slate-500">Record full client, address, branch count, and project commercials</p>
            </div>
          </div>

          <form onSubmit={handleEntrySubmit} className="space-y-5 text-xs">
            {/* Section 1: Company & Contact Person */}
            <div className="space-y-3">
              <span className="font-bold text-blue-700 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
                <Building2 className="w-3.5 h-3.5" />
                <span>1. Company & Contact Person</span>
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Company / Organization Name *</label>
                  <input
                    type="text"
                    required
                    value={entryForm.companyName}
                    onChange={(e) => setEntryForm({ ...entryForm, companyName: e.target.value })}
                    placeholder="e.g. Apex Health Systems"
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Contact Person Name *</label>
                  <input
                    type="text"
                    required
                    value={entryForm.customerName}
                    onChange={(e) => setEntryForm({ ...entryForm, customerName: e.target.value })}
                    placeholder="e.g. Dr. Rajesh Kumar"
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Primary Mobile Phone *</label>
                  <input
                    type="tel"
                    required
                    value={entryForm.phone}
                    onChange={(e) => setEntryForm({ ...entryForm, phone: e.target.value })}
                    placeholder="+91 98400 12345"
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Email Address</label>
                  <input
                    type="email"
                    value={entryForm.email}
                    onChange={(e) => setEntryForm({ ...entryForm, email: e.target.value })}
                    placeholder="admin@apexhealth.com"
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Location & Address */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <span className="font-bold text-blue-700 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
                <Building2 className="w-3.5 h-3.5" />
                <span>2. Geographical Location</span>
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">State *</label>
                  <select
                    value={entryForm.state}
                    onChange={(e) => handleStateChange(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none bg-white"
                  >
                    {Object.keys(INDIAN_STATES_AND_DISTRICTS).map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">District *</label>
                  <select
                    value={entryForm.district}
                    onChange={(e) => setEntryForm({ ...entryForm, district: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none bg-white"
                  >
                    {(INDIAN_STATES_AND_DISTRICTS[entryForm.state] || []).map(dist => (
                      <option key={dist} value={dist}>{dist}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Area / Locality</label>
                  <input
                    type="text"
                    value={entryForm.area}
                    onChange={(e) => setEntryForm({ ...entryForm, area: e.target.value })}
                    placeholder="e.g. Anna Nagar West"
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Project Commercials */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <span className="font-bold text-blue-700 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>3. Project Commercials & Scope</span>
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Interested Software Product *</label>
                  <select
                    value={entryForm.productCatalogId}
                    required
                    onChange={(e) => {
                      const selected = catalogProducts.find(product => product.id === e.target.value);
                      if (!selected) return;
                      const price = Number(selected.basePrice) || 0;
                      const amc = selected.defaultAmcType === 'amount' ? Number(selected.defaultAmc) || 0 : Math.round(price * (Number(selected.defaultAmc) || 0) / 100);
                      setEntryForm(previous => ({ ...previous, productCatalogId: selected.id, projectName: selected.productName, quotationValue: String(price), amcValue: String(amc) }));
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none bg-white"
                  >
                    <option value="">{catalogProducts.length ? 'Select a product' : 'No products in Master Catalog'}</option>
                    {catalogProducts.map(product => (
                      <option key={product.id} value={product.id}>{product.productName}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Proposed Quotation Value (₹) *</label>
                  <input
                    type="number"
                    value={entryForm.quotationValue}
                    onChange={(e) => setEntryForm({ ...entryForm, quotationValue: e.target.value })}
                    placeholder="e.g. 250000"
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Annual Maintenance AMC Value (₹)</label>
                  <input
                    type="number"
                    value={entryForm.amcValue}
                    onChange={(e) => setEntryForm({ ...entryForm, amcValue: e.target.value })}
                    placeholder="Auto 15% (e.g. 37500)"
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Requirement Notes & Client Scope</label>
                <textarea
                  rows={3}
                  value={entryForm.projectRemark}
                  onChange={(e) => setEntryForm({ ...entryForm, projectRemark: e.target.value })}
                  placeholder="Notes on client workflow, custom module requests, timelines, and next demo..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
              <button
                type="submit"
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center space-x-2"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Save Lead & Generate Branded Quotation PDF</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================
          VIEW B: LEAD DIRECTORY TABLE VIEW (Primary High-Performance View)
         ======================================================== */}
      {!isEntryView && !isFeedView && (
        <div className="space-y-3">
          {/* Uniform Date Range Filter & Export Bar */}
          <DateRangeFilterBar 
            fromDate={fromDate}
            toDate={toDate}
            preset={datePreset}
            onPresetChange={value => { setTodayFollowUpsOnly(false); setDatePreset(value); }}
            onFromDateChange={value => { setTodayFollowUpsOnly(false); setFromDate(value); }}
            onToDateChange={value => { setTodayFollowUpsOnly(false); setToDate(value); }}
            onReset={() => {
              setTodayFollowUpsOnly(false);
              setFromDate('');
              setToDate('');
              setDatePreset('all');
            }}
            onExportCSV={handleExportCSV}
            onExportPDF={handleExportPDF}
            recordCount={filteredEnquiries.length}
            label="Enquiry Date Filter"
          />

          {todayFollowUpsOnly && (
            <div className="flex items-center justify-between rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-900">
              <span>Showing active enquiries with follow-ups due today ({todayFollowUps.length})</span>
              <button type="button" onClick={() => setTodayFollowUpsOnly(false)} className="font-semibold text-orange-800 underline underline-offset-2 hover:text-orange-950">Clear filter</button>
            </div>
          )}

          {/* Table Filters & Search Bar */}
          <div className="bg-white p-3 sm:p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 min-w-0">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search ENQ ID, Company, Contact, Phone, or Product..."
                className="w-full bg-slate-50 text-slate-800 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none transition shadow-2xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:justify-end min-w-0">
              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full max-w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none sm:w-auto"
              >
                <option value="All">All Statuses ({safeEnquiries.length})</option>
                <option value="New">New</option>
                <option value="In Discussion">In Discussion</option>
                <option value="Demo Scheduled">Demo Scheduled</option>
                <option value="Quotation Sent">Quotation Sent</option>
                <option value="Converted">Converted</option>
                <option value="Lost">Lost</option>
              </select>

              {/* Product Filter */}
              <select
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                className="hidden max-w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none sm:inline-block sm:w-auto"
              >
                <option value="All">All Products</option>
                {safeProducts.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>

              <div className="flex items-center rounded-xl bg-slate-100 p-1" role="group" aria-label="Lead directory view">
                <button type="button" onClick={() => setViewMode('table')} aria-label="Table View" aria-pressed={viewMode === 'table'} title="Table View" className={`rounded-lg p-2 ${viewMode === 'table' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>
                  <List className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setViewMode('cards')} aria-label="Card Grid View" aria-pressed={viewMode === 'cards'} title="Card Grid View" className={`rounded-lg p-2 ${viewMode === 'cards' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>
                  <LayoutGrid className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* HIGH-PERFORMANCE TABLE VIEW */}
          {viewMode === 'table' ? <div className="relative z-10 w-full min-w-0 overflow-visible rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="w-full min-w-0">
              <table className="w-full table-fixed border-collapse text-left text-xs">
                <colgroup>
                  <col className="w-[15%]" />
                  <col className="w-[17%]" />
                  <col className="w-[16%]" />
                  <col className="w-[12%]" />
                  <col className="w-[15%]" />
                  <col className="w-[9%]" />
                  <col className="w-[16%]" />
                </colgroup>
                <thead>
                  <tr className="bg-[#fff7e8] text-slate-700 font-semibold border-b border-[#f39a0d]/30">
                    <th className="p-2.5 sm:p-3">Enquiry No / Date</th>
                    <th className="p-2.5 sm:p-3">Company & Contact Info</th>
                    <th className="p-2.5 sm:p-3">Product & Location</th>
                    <th className="p-2.5 text-right sm:p-3">Quotation Value (₹)</th>
                    <th className="p-2.5 sm:p-3">Lead Status</th>
                    <th className="p-2.5 text-center sm:p-3">Interactions</th>
                    <th className="p-2.5 text-right sm:p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredEnquiries.length > 0 ? (
                    filteredEnquiries.map(enq => {
                      const interactionsCount = (enq.interactions || []).length || 1;
                      const isConverted = enq.status === 'Converted' || !!enq.convertedClientId;
                      const actionMenuId = enq.id || enq.enquiryNo;

                      return (
                        <tr key={enq.id} className="hover:bg-slate-50/80 transition">
                          <td className="break-words p-2.5 sm:p-3">
                            <span className="block break-all font-mono font-bold text-blue-600">{enq.enquiryNo}</span>
                            <span className="text-[10px] text-slate-400">{enq.date}</span>
                            <div className="text-[10px] text-indigo-600 font-semibold mt-0.5 flex items-center space-x-1">
                              <Calendar className="w-3 h-3" />
                              <span>Due: {enq.nextFollowUpDate || '-'}</span>
                            </div>
                          </td>

                          <td className="break-words p-2.5 sm:p-3">
                            <div className="break-words font-bold text-slate-900 text-sm">{enq.companyName}</div>
                            <div className="break-words text-[11px] font-medium text-slate-700">{enq.customerName}</div>
                            <div className="mt-1 flex flex-col items-start gap-1 text-[11px] text-slate-500">
                              <a href={`tel:${enq.phone}`} className="inline-flex max-w-full items-center gap-1 break-all text-blue-700 hover:underline">
                                <Phone className="h-3 w-3 shrink-0" />
                                <span>{enq.phone}</span>
                              </a>
                              {enq.email && (
                                <>
                                  <span>•</span>
                                  <a href={`mailto:${enq.email}`} className="inline-flex max-w-full items-start gap-1 text-slate-600 hover:underline">
                                    <Mail className="mt-0.5 h-3 w-3 shrink-0" />
                                    <span className="break-all">{enq.email}</span>
                                  </a>
                                </>
                              )}
                            </div>
                          </td>

                          <td className="break-words p-2.5 sm:p-3">
                            <div className="break-words font-semibold text-slate-800">{enq.projectName || enq.interestedProduct}</div>
                            <div className="text-[11px] text-slate-500">{enq.district || 'Chennai'}, {enq.state || 'Tamil Nadu'}</div>
                            <div className="text-[10px] text-slate-400">{enq.totalBranches || 1} Branches • Rep: {enq.assignedToName || 'Admin'}</div>
                          </td>

                          <td className="break-words p-2.5 text-right sm:p-3">
                            <div className="font-bold text-slate-900 text-sm font-mono">
                              ₹{(enq.quotationValue || enq.budget || 0).toLocaleString('en-IN')}
                            </div>
                            {enq.amcValue > 0 && (
                              <div className="text-[10px] text-amber-600 font-semibold font-mono">
                                AMC: ₹{(enq.amcValue || 0).toLocaleString('en-IN')}
                              </div>
                            )}
                          </td>

                          <td className="p-2.5 sm:p-3">
                            <select
                              value={enq.status}
                              onChange={(e) => handleStatusChange(enq, e.target.value)}
                              className={`max-w-full text-[10px] sm:text-[11px] font-bold rounded-lg px-1.5 sm:px-2.5 py-1 border outline-none cursor-pointer ${getStatusBadgeStyle(enq.status)}`}
                            >
                              <option value="New">New</option>
                              <option value="In Discussion">In Discussion</option>
                              <option value="Demo Scheduled">Demo Scheduled</option>
                              <option value="Quotation Sent">Quotation Sent</option>
                              <option value="Converted">Converted (Client)</option>
                              <option value="Lost">Lost</option>
                            </select>
                          </td>

                          <td className="p-2.5 text-center sm:p-3">
                            <button
                              onClick={() => setSelectedEnquiryForInteractions(enq)}
                              className="inline-flex max-w-full items-center space-x-1 rounded-lg border border-purple-200 bg-purple-50 px-1.5 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-purple-700 transition hover:bg-purple-100"
                              title="View & Log Interaction History"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{interactionsCount}</span>
                            </button>
                          </td>

                          <td className="p-2.5 sm:p-3">
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              {/* Direct Convert to Client Action Button */}
                              {!isConverted ? (
                                <button
                                  onClick={() => handleMakeClient(enq)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-[10px] font-bold text-white shadow-xs transition hover:bg-emerald-700 hover:shadow-md active:scale-95"
                                  title="Transfer lead to Client Directory and mark converted"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Convert</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => navigateTo('client')}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-1.5 py-1.5 text-[10px] font-bold text-emerald-700 transition hover:bg-emerald-100"
                                  title="Click to view client in Client Directory"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Client</span>
                                </button>
                              )}

                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={() => setOpenActionMenuId(openActionMenuId === actionMenuId ? null : actionMenuId)}
                                  aria-label={`More actions for ${enq.enquiryNo || enq.companyName}`}
                                  aria-haspopup="menu"
                                  aria-expanded={openActionMenuId === actionMenuId}
                                  className={`rounded-lg border p-1.5 transition ${openActionMenuId === actionMenuId ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-800'}`}
                                  title="More actions"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>
                                {openActionMenuId === actionMenuId && (
                                  <div role="menu" className="absolute right-0 top-full z-50 mt-1.5 w-56 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl">
                                    <button type="button" role="menuitem" onClick={() => { setSelectedEnquiryForQuote(enq); setOpenActionMenuId(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700">
                                      <FileText className="h-4 w-4" />Generate / view quotation
                                    </button>
                                    <button type="button" role="menuitem" onClick={() => { setSelectedEnquiryForWhatsApp(enq); setOpenActionMenuId(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700">
                                      <MessageCircle className="h-4 w-4" />Send WhatsApp follow-up
                                    </button>
                                    <button type="button" role="menuitem" onClick={() => { setSelectedEnquiryForContact(enq); setOpenActionMenuId(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700">
                                      <User className="h-4 w-4" />View contact information
                                    </button>
                                    <button type="button" role="menuitem" onClick={() => { setSelectedEnquiryForEdit(enq); setOpenActionMenuId(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-amber-50 hover:text-amber-700">
                                      <Edit3 className="h-4 w-4" />Edit enquiry
                                    </button>
                                    <div className="my-1 border-t border-slate-100" />
                                    <button type="button" role="menuitem" onClick={() => { setEnquiryToDelete(enq); setOpenActionMenuId(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50">
                                      <Trash2 className="h-4 w-4" />Delete enquiry
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="7" className="p-10 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center space-y-2">
                          <Building2 className="w-8 h-8 text-slate-300" />
                          <p className="font-semibold text-slate-600">No enquiries or leads found</p>
                          <p className="text-xs text-slate-400">Try adjusting your search query or filters above.</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div> : (
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredEnquiries.map(enq => {
                const isConverted = enq.status === 'Converted' || !!enq.convertedClientId;
                return (
                  <article key={enq.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] font-bold text-blue-700">{enq.enquiryNo}</p>
                        <h3 className="mt-1 truncate text-sm font-bold text-slate-900">{enq.companyName}</h3>
                        <p className="text-xs text-slate-600">{enq.customerName} Â· {enq.phone}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700">{enq.status}</span>
                    </div>
                    <div className="mt-3 border-t border-slate-100 pt-3 text-xs">
                      <p className="font-semibold text-slate-800">{enq.projectName || enq.interestedProduct}</p>
                      <p className="mt-1 text-slate-500">{enq.district || 'Chennai'}, {enq.state || 'Tamil Nadu'}</p>
                      <p className="mt-2 font-mono font-bold text-slate-900">₹{Number(enq.quotationValue || enq.budget || 0).toLocaleString('en-IN')}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                      <button type="button" onClick={() => setSelectedEnquiryForView(enq)} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700"><Eye className="h-3.5 w-3.5" />Details</button>
                      {!isConverted && <button type="button" onClick={() => handleMakeClient(enq)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"><UserCheck className="h-3.5 w-3.5" />Convert to Client</button>}
                    </div>
                  </article>
                );
              })}
              {!filteredEnquiries.length && <p className="col-span-full rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">No enquiries match the current filters.</p>}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          VIEW C: INTERACTION FEED (Sidebar Driven)
         ======================================================== */}
      {isFeedView && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-3 sm:p-5 lg:p-6 space-y-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100 min-w-0">
            <div>
              <h2 className="text-base font-bold text-slate-900">CRM Interaction Feed & Client Agenda</h2>
              <p className="text-xs text-slate-500">Live stream of all communications, calls, demos, and scheduled touchpoints</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 min-w-0">
            {safeEnquiries.map(enq => (
              <div key={enq.id || enq.enquiryNo} className="p-3 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 min-w-0">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                    <span className="font-mono text-xs font-bold text-blue-600 shrink-0">{enq.enquiryNo}</span>
                    <strong className="text-slate-900 text-sm break-words">{enq.companyName}</strong>
                    <span className="text-xs text-slate-500 break-words">({enq.customerName})</span>
                  </div>
                  <button
                    onClick={() => setSelectedEnquiryForInteractions(enq)}
                    className="text-xs font-bold text-[#a65a00] hover:text-[#f39a0d] hover:underline inline-flex items-center gap-1 self-start shrink-0"
                  >
                    <span>Open History</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 break-words">{enq.notes || enq.projectRemark || 'Discovery call completed.'}</p>
                <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                  <span className="break-words">Product: {enq.projectName || enq.interestedProduct}</span>
                  <span>•</span>
                  <span>Next Follow-up: <strong>{enq.nextFollowUpDate || '-'}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- MODAL 1: INSTANT BRANDED QUOTATION PDF MODAL --- */}
      <QuotationPDFModal 
        isOpen={!!selectedEnquiryForQuote}
        onClose={() => setSelectedEnquiryForQuote(null)}
        quotationData={selectedEnquiryForQuote}
      />

      {/* --- MODAL 2: CONFIRM DELETE ENQUIRY --- */}
      {enquiryToDelete && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="p-3 bg-rose-50 rounded-2xl">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">Delete Enquiry Record?</h3>
                <p className="text-xs text-slate-500">This action will remove {enquiryToDelete.enquiryNo}</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
              Are you sure you want to permanently remove lead for <strong>{enquiryToDelete.companyName}</strong> ({enquiryToDelete.customerName})?
            </p>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setEnquiryToDelete(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs shadow-md transition"
              >
                Delete Enquiry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 3: INTERACTION HISTORY MODAL --- */}
      <InteractionHistoryModal 
        isOpen={!!selectedEnquiryForInteractions}
        onClose={() => setSelectedEnquiryForInteractions(null)}
        enquiry={currentInteractionEnquiry}
        onMakeClient={handleMakeClient}
      />

      {/* --- MODAL 5: CLIENT CONTACT MODAL --- */}
      <ClientContactModal 
        isOpen={!!selectedEnquiryForContact}
        onClose={() => setSelectedEnquiryForContact(null)}
        enquiry={selectedEnquiryForContact}
      />

      {/* --- MODAL 6: NEW ENQUIRY MODAL (Full Drawer/Modal) --- */}
      <NewEnquiryModal 
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
      />

      {/* --- MODAL 7: EDIT ENQUIRY MODAL --- */}
      <EditEnquiryModal 
        isOpen={!!selectedEnquiryForEdit}
        onClose={() => setSelectedEnquiryForEdit(null)}
        enquiry={selectedEnquiryForEdit}
        onMakeClient={handleMakeClient}
      />

      {/* --- MODAL 8: ENQUIRY DETAIL MODAL --- */}
      <EnquiryDetailModal 
        isOpen={!!selectedEnquiryForView}
        onClose={() => setSelectedEnquiryForView(null)}
        enquiry={selectedEnquiryForView}
        onMakeClient={handleMakeClient}
        onQuote={(enq) => {
          setSelectedEnquiryForView(null);
          setSelectedEnquiryForQuote(enq);
        }}
        onEdit={(enq) => {
          setSelectedEnquiryForView(null);
          setSelectedEnquiryForEdit(enq);
        }}
      />

      {/* --- MODAL 9: WHATSAPP MESSAGE & CLOUD API MODAL --- */}
      <WhatsAppMessageModal 
        isOpen={!!selectedEnquiryForWhatsApp}
        onClose={() => setSelectedEnquiryForWhatsApp(null)}
        recipient={selectedEnquiryForWhatsApp ? {
          ...selectedEnquiryForWhatsApp,
          name: selectedEnquiryForWhatsApp.customerName,
          recordId: selectedEnquiryForWhatsApp.id,
          recordType: 'enquiry'
        } : {}}
        recordType="enquiry"
      />
    </div>
  );
};

export default EnquiryView;
