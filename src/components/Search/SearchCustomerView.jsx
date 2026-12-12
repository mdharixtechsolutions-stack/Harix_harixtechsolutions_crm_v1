import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { 
  Eye, 
  Edit3, 
  FileText, 
  CreditCard, 
  Building2, 
  Phone, 
  X, 
  AlertCircle, 
  CheckCircle2, 
  Mail, 
  MapPin, 
  DollarSign, 
  LayoutGrid, 
  List, 
  Receipt, 
  MessageCircle, 
  ArrowRight,
  TrendingUp,
  Briefcase,
  Layers,
  Sparkles,
  Trash2,
  Calendar,
  MoreVertical
} from 'lucide-react';
import { ReceiptModal } from './ReceiptModal';
import { QuotationPDFModal } from '../Quotation/QuotationPDFModal';
import { WhatsAppMessageModal } from '../WhatsApp/WhatsAppMessageModal';
import { ClientInvoiceModal } from '../Client/ClientInvoiceModal';
import { getCustomerBalance } from '../../utils/customerBalance';

const demoCustomerIds = new Set(['cus-101', 'cus-102', 'cus-103', 'cus-104']);

export const SearchCustomerView = () => {
  const { 
    customers = [], 
    enquiries = [],
    invoices = [],
    receipts = [],
    updateCustomer, 
    deleteCustomer,
    showToast,
    navigateTo 
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const viewMode = 'table';
  const [selectedCustomerForReceipt, setSelectedCustomerForReceipt] = useState(null);
  const [selectedCustomerForQuote, setSelectedCustomerForQuote] = useState(null);
  const [selectedCustomerForWhatsApp, setSelectedCustomerForWhatsApp] = useState(null);
  const [selectedCustomerForInvoice, setSelectedCustomerForInvoice] = useState(null);
  const [viewingProfileCustomer, setViewingProfileCustomer] = useState(null);
  const [actionMenu, setActionMenu] = useState(null);

  const inputRef = useRef(null);
  const actionMenuRef = useRef(null);

  // Auto-focus on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!actionMenu) return undefined;
    const closeOnOutsideClick = event => {
      if (actionMenuRef.current?.contains(event.target) || actionMenu.trigger?.contains(event.target)) return;
      setActionMenu(null);
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') setActionMenu(null);
    };
    const closeOnScroll = () => setActionMenu(null);
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('scroll', closeOnScroll, true);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('scroll', closeOnScroll, true);
    };
  }, [actionMenu]);

  const safeCustomers = Array.isArray(customers) ? customers : [];
  const safeEnquiries = Array.isArray(enquiries) ? enquiries : [];
  const existingEnquiryNumbers = useMemo(
    () => new Set(safeEnquiries.map(enquiry => String(enquiry.enquiryNo || '').trim().toLowerCase()).filter(Boolean)),
    [safeEnquiries]
  );
  const searchableCustomers = useMemo(
    () => safeCustomers.filter(customer => {
      if (demoCustomerIds.has(String(customer.id || '').toLowerCase())) return false;
      const sourceEnquiry = String(customer.convertedFromEnquiry || '').trim().toLowerCase();
      return !sourceEnquiry || existingEnquiryNumbers.has(sourceEnquiry);
    }),
    [safeCustomers, existingEnquiryNumbers]
  );
  const query = searchTerm.trim().toLowerCase();
  const hasTypedQuery = query.length > 0;
  const hasDateFilter = Boolean(dateFrom || dateTo);
  const toInputDate = date => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Combine text lookup with the customer onboarding / conversion date range.
  const filteredCustomers = useMemo(() => {
    return searchableCustomers.filter(c => {
      const rawDate = c.convertedDate || c.createdAt || c.created_at || '';
      const customerDate = /^\d{4}-\d{2}-\d{2}/.test(String(rawDate)) ? String(rawDate).slice(0, 10) : '';
      if ((dateFrom && (!customerDate || customerDate < dateFrom)) || (dateTo && (!customerDate || customerDate > dateTo))) return false;
      if (!hasTypedQuery) return true;
      const matchId = (c.customerId || '').toLowerCase().includes(query);
      const matchCompany = (c.companyName || '').toLowerCase().includes(query);
      const matchName = (c.name || '').toLowerCase().includes(query);
      const matchPhone = (c.phone || '').replace(/\s+/g, '').includes(query.replace(/\s+/g, ''));
      const matchEmail = (c.email || '').toLowerCase().includes(query);
      const matchCity = (c.city || '').toLowerCase().includes(query);
      const matchState = (c.state || '').toLowerCase().includes(query);
      const matchGst = (c.gstin || '').toLowerCase().includes(query);
      const matchStatus = (c.status || '').toLowerCase().includes(query);
      const matchProduct = Array.isArray(c.activeProducts) 
        ? c.activeProducts.some(p => p.toLowerCase().includes(query))
        : (c.activeProducts || '').toLowerCase().includes(query);

      return matchId || matchCompany || matchName || matchPhone || matchEmail || matchCity || matchState || matchGst || matchStatus || matchProduct;
    });
  }, [searchableCustomers, query, hasTypedQuery, dateFrom, dateTo]);

  const handleQuoteClick = (customer) => {
    setSelectedCustomerForQuote({
      ...customer,
      quotationNo: `HTS-QT-${new Date().getFullYear()}-${customer.customerId?.replace(/[^0-9]/g, '') || String(Date.now()).slice(-4)}`,
      date: new Date().toISOString().split('T')[0],
      clientName: customer.name || 'Authorized Client',
      companyName: customer.companyName,
      phone: customer.phone,
      email: customer.email,
      state: customer.state || 'Tamil Nadu',
      district: customer.city || 'Chennai',
      projectName: Array.isArray(customer.activeProducts) ? customer.activeProducts[0] : (customer.activeProducts || 'Harix ERP Enterprise Suite'),
      pricing: customer.totalOrdersValue || 125000,
      quoteAmount: customer.totalOrdersValue || 125000
    });
  };

  const handleDeleteCustomer = async (customer) => {
    const companyName = customer.companyName || customer.customerId || 'this customer';
    if (!window.confirm(`Remove ${companyName} from the Customer Directory? Financial and AMC history will be retained.`)) return;
    const deleted = await deleteCustomer(customer.id || customer.customerId);
    if (deleted) {
      showToast?.({ title: 'Customer removed', message: `${companyName} was removed from Search Customer.`, type: 'success' });
    }
  };

  // const quickSuggestionKeywords = [
  //   { label: 'Active Clients', query: 'Active' },
  //   { label: 'CUS-2001', query: 'CUS-2001' },
  //   { label: 'Chennai', query: 'Chennai' },
  //   { label: 'ERP Software', query: 'ERP' },
  //   { label: 'Manufacturing', query: 'Manufacturing' },
  //   { label: 'Pending Dues', query: 'Pending' }
  // ];

  return (
    <div className="w-full px-4 sm:px-6 py-2 space-y-4 pb-12">

      {/* Main Search Bar Container */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-6 transition duration-200">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
          <div className="flex items-center space-x-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Customer 360 Account Lookup
              </h1>
              <p className="text-xs text-slate-500">
                Search active client masters by Customer ID, Company Name, Contact Person, or Phone
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs text-slate-400">
            <span className="px-2.5 py-1 bg-slate-50 border border-slate-200/80 rounded-lg font-mono">
              Total Clients: {searchableCustomers.length}
            </span>
          </div>
        </div>

        {/* Search Input Box */}
        <div className="relative mt-2">
          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Type CUS ID (e.g. CUS-2001), Company Name, Mobile Number, or City..."
            className="w-full pl-4 pr-11 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium rounded-xl border border-slate-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 transition outline-none"
          />
          {searchTerm && (
            <button
              onClick={() => {
                setSearchTerm('');
                inputRef.current?.focus();
              }}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition"
              title="Clear search"
            >
              <div className="p-1 rounded-full hover:bg-slate-200 text-slate-500">
                <X className="w-4 h-4" />
              </div>
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500"><Calendar className="h-3.5 w-3.5" /> Customer date</span>
          <button type="button" onClick={() => { setDateFrom(''); setDateTo(''); }} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${!hasDateFilter ? 'border-orange-200 bg-orange-50 text-orange-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-orange-50 hover:text-orange-700'}`}>All</button>
          <button type="button" onClick={() => { const today = toInputDate(new Date()); setDateFrom(today); setDateTo(today); }} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${dateFrom === toInputDate(new Date()) && dateTo === toInputDate(new Date()) ? 'border-orange-200 bg-orange-50 text-orange-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-orange-50 hover:text-orange-700'}`}>Today</button>
          <button type="button" onClick={() => { const now = new Date(); const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); setDateFrom(toInputDate(start)); setDateTo(toInputDate(now)); }} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${(() => { const now = new Date(); const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); return dateFrom === toInputDate(start) && dateTo === toInputDate(now); })() ? 'border-orange-300 bg-orange-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-orange-50 hover:text-orange-700'}`}>This Week</button>
          <button type="button" onClick={() => { const now = new Date(); setDateFrom(toInputDate(new Date(now.getFullYear(), now.getMonth(), 1))); setDateTo(toInputDate(now)); }} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${dateFrom === toInputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)) && dateTo === toInputDate(new Date()) ? 'border-orange-300 bg-orange-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-orange-50 hover:text-orange-700'}`}>This month</button>
          <label className="flex items-center gap-1 text-xs text-slate-500">From<input type="date" value={dateFrom} max={dateTo || undefined} onChange={event => setDateFrom(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-orange-500" /></label>
          <label className="flex items-center gap-1 text-xs text-slate-500">To<input type="date" value={dateTo} min={dateFrom || undefined} onChange={event => setDateTo(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-orange-500" /></label>
          {hasDateFilter && <button type="button" onClick={() => { setDateFrom(''); setDateTo(''); }} className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50">Clear dates</button>}
          {hasDateFilter && <span className="text-xs text-slate-500">{filteredCustomers.length} match{filteredCustomers.length === 1 ? '' : 'es'}</span>}
        </div>

       
      </div>

      {/* Show all customers initially, then narrow the list as the user searches. */}
      <div className="space-y-3">
          {/* No results match state */}
          {filteredCustomers.length === 0 ? (
            <motion.div
              key="customer-no-results"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-xs space-y-3"
            >
              <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 mx-auto flex items-center justify-center">
                <AlertCircle className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                {hasTypedQuery ? `No matching customers found for "${searchTerm}"` : hasDateFilter ? 'No customers match the selected date range' : 'No customer records yet'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {hasTypedQuery
                  ? 'No client records matched your query. Verify the spelling, try searching by mobile number, or check the full client master.'
                  : hasDateFilter ? 'Try another onboarding date range or clear the date filter.' : 'Customers added to the client master will appear here.'}
              </p>
              {(hasTypedQuery || hasDateFilter) && <div className="pt-2">
                <button
                  onClick={() => { setSearchTerm(''); setDateFrom(''); setDateTo(''); }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
                >
                  Clear Filters
                </button>
              </div>}
            </motion.div>
          ) : viewMode === 'grid' ? (
            /* GRID VIEW */
            <motion.div
              key="customer-grid"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="grid grid-cols-1 gap-4 mt-6 md:grid-cols-2"
            >
              <AnimatePresence mode="popLayout">
              {filteredCustomers.map((cust) => {
                const { totalDue } = getCustomerBalance(cust, invoices, receipts);
                const statusColor = 
                  cust.status === 'Active' ? 'text-orange-700 bg-orange-50 border-orange-200' :
                  cust.status === 'Overdue' ? 'text-rose-700 bg-rose-50 border-rose-200' :
                  'text-slate-700 bg-slate-50 border-slate-200';

                return (
                  <motion.article
                    key={cust.id || cust.customerId}
                    layout
                    initial={{ opacity: 0, y: 10, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.99 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between space-y-4 hover:border-orange-300 group"
                  >
                    {/* Top Row: Customer ID & Status */}
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-orange-700 bg-orange-50 px-2.5 py-1 rounded-lg border border-orange-100">
                            {cust.customerId || 'CUS-NEW'}
                          </span>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${statusColor}`}>
                          {cust.status || 'Active'}
                        </span>
                      </div>

                      {/* Company Name & Contact */}
                      <h3 className="font-bold text-base text-slate-900 group-hover:text-orange-600 transition line-clamp-1">
                        {cust.companyName || 'Enterprise Client'}
                      </h3>
                      <div className="flex items-center space-x-1.5 text-xs text-slate-600 mt-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-medium truncate">{cust.name || 'Primary Contact'}</span>
                        {cust.city && (
                          <span className="text-slate-400 text-[11px]">Â· {cust.city}</span>
                        )}
                      </div>
                    </div>

                    {/* Metadata & Financials */}
                    <div className="space-y-1.5 py-2.5 px-3 bg-slate-50/80 rounded-2xl border border-slate-100 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 text-[11px]">Phone:</span>
                        <a 
                          href={`tel:${cust.phone}`}
                          className="font-mono font-medium text-slate-700 hover:text-orange-600 transition"
                        >
                          {cust.phone || '-'}
                        </a>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 text-[11px]">Total Orders:</span>
                        <span className="font-bold text-slate-800 font-mono">
                          &#8377;{Number(cust.totalOrdersValue || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 text-[11px]">Pending Dues:</span>
                        <span className={`font-mono font-bold ${totalDue > 0 ? 'text-rose-600' : 'text-orange-600'}`}>
                          &#8377;{Number(totalDue).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-200/50">
                        <span>AMC: {cust.amcStatus || 'Active'}</span>
                        <span>Products: {Array.isArray(cust.activeProducts) ? cust.activeProducts.length : (cust.activeProducts ? 1 : 0)}</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-1 flex flex-wrap items-center gap-1.5 border-t border-slate-100">
                      {/* [View] Action */}
                      <button
                        onClick={() => setViewingProfileCustomer(cust)}
                        className="flex-1 min-w-[70px] inline-flex items-center justify-center space-x-1 px-2.5 py-1.5 bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-orange-700 text-xs font-semibold rounded-xl transition border border-transparent hover:border-orange-200"
                        title="View Customer Profile & 360 Summary"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>

                      {/* [Payment & Receipts] Action */}
                      <button
                        onClick={() => setSelectedCustomerForReceipt(cust)}
                        className="flex-1 min-w-[90px] inline-flex items-center justify-center space-x-1 px-2.5 py-1.5 bg-orange-50 hover:bg-orange-600 text-orange-700 hover:text-white text-xs font-bold rounded-xl transition border border-orange-200 hover:border-orange-600"
                        title="Record Payment Receipt"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Receipt</span>
                      </button>
                      <button
                        onClick={() => setSelectedCustomerForInvoice(cust)}
                        className="flex-1 min-w-[105px] inline-flex items-center justify-center space-x-1 px-2.5 py-1.5 bg-slate-50 hover:bg-orange-50 text-slate-700 hover:text-orange-700 text-xs font-semibold rounded-xl transition border border-slate-200 hover:border-orange-200"
                        title="View payment history and reprint previous receipts"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>History</span>
                      </button>

                      {/* [Quote] Action */}
                      <button
                        onClick={() => handleQuoteClick(cust)}
                        className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl transition border border-transparent hover:border-indigo-200"
                        title="Create Proposal / Quotation"
                      >
                        <FileText className="w-4 h-4" />
                      </button>

                      {/* [Edit] Action */}
                      <button
                        onClick={() => {
                          navigateTo('client');
                        }}
                        className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-xl transition border border-transparent hover:border-amber-200"
                        title="Edit in Client Directory"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      {/* [WhatsApp] Action */}
                      <button
                        onClick={() => setSelectedCustomerForWhatsApp(cust)}
                        className="p-1.5 text-slate-500 hover:text-orange-700 hover:bg-orange-50 rounded-xl transition border border-transparent hover:border-orange-200"
                        title="Send WhatsApp Message"
                      >
                        <MessageCircle className="w-4 h-4 text-orange-600" />
                      </button>
                      <button
                        onClick={() => handleDeleteCustomer(cust)}
                        className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition border border-transparent hover:border-rose-200"
                        title="Delete customer"
                        aria-label={`Delete ${cust.companyName || cust.customerId}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.article>
                );
              })}
              </AnimatePresence>
            </motion.div>
          ) : (
            /* TABLE VIEW */
            <motion.div
              key="customer-table"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="min-w-0 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
            >
              <div className="w-full overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[1050px] text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3 px-4">CUS ID</th>
                      <th className="py-3 px-4">Company Name</th>
                      <th className="py-3 px-4">Contact Person</th>
                      <th className="py-3 px-4">Mobile</th>
                      <th className="py-3 px-4">Total Orders (&#8377;)</th>
                      <th className="py-3 px-4">Pending Dues (&#8377;)</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <AnimatePresence mode="popLayout">
                    {filteredCustomers.map((cust) => {
                      const { totalDue } = getCustomerBalance(cust, invoices, receipts);
                      return (
                        <motion.tr
                          key={cust.id || cust.customerId}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          transition={{ duration: 0.18, ease: 'easeOut' }}
                          className="hover:bg-orange-50/40 transition"
                        >
                          <td className="py-3 px-4 font-mono font-bold text-orange-700">
                            {cust.customerId || 'CUS-NEW'}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {cust.companyName || 'Enterprise Client'}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {cust.name || 'Primary Contact'}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {cust.phone || '-'}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold text-slate-800">
                            &#8377;{Number(cust.totalOrdersValue || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold">
                            <span className={totalDue > 0 ? 'text-rose-600' : 'text-orange-600'}>
                              &#8377;{Number(totalDue).toLocaleString('en-IN')}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                              cust.status === 'Active' ? 'text-orange-700 bg-orange-50 border-orange-200' :
                              'text-slate-700 bg-slate-50 border-slate-200'
                            }`}>
                              {cust.status || 'Active'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              aria-label={`Actions for ${cust.companyName || cust.customerId}`}
                              aria-haspopup="menu"
                              aria-expanded={actionMenu?.customerId === (cust.id || cust.customerId)}
                              onClick={event => {
                                if (actionMenu?.customerId === (cust.id || cust.customerId)) {
                                  setActionMenu(null);
                                  return;
                                }
                                const rect = event.currentTarget.getBoundingClientRect();
                                const menuWidth = 208;
                                const menuHeight = 310;
                                setActionMenu({
                                  customer: cust,
                                  customerId: cust.id || cust.customerId,
                                  trigger: event.currentTarget,
                                  top: Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - menuHeight - 8)),
                                  left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8))
                                });
                              }}
                              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition ${actionMenu?.customerId === (cust.id || cust.customerId) ? 'border-blue-300 bg-blue-50 text-[#155da8]' : 'border-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-50 hover:text-[#155da8]'}`}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>
                          </td>
                        </motion.tr>
                      );
                    })}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </div>

      {actionMenu && createPortal(
        <div
          ref={actionMenuRef}
          role="menu"
          aria-label={`Actions for ${actionMenu.customer.companyName || actionMenu.customer.customerId}`}
          style={{ position: 'fixed', top: actionMenu.top, left: actionMenu.left, width: 208, zIndex: 100 }}
          className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/15 animate-in fade-in zoom-in-95 duration-100"
        >
          <p className="border-b border-slate-100 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Customer actions</p>
          {[
            { label: 'View profile', icon: Eye, run: () => setViewingProfileCustomer(actionMenu.customer) },
            { label: 'Record payment', icon: CreditCard, run: () => setSelectedCustomerForReceipt(actionMenu.customer) },
            { label: 'Receipt history', icon: Receipt, run: () => setSelectedCustomerForInvoice(actionMenu.customer) },
            { label: 'Create quotation', icon: FileText, run: () => handleQuoteClick(actionMenu.customer) },
            { label: 'Edit in Client Directory', icon: Edit3, run: () => navigateTo('client') },
            { label: 'WhatsApp follow-up', icon: MessageCircle, run: () => setSelectedCustomerForWhatsApp(actionMenu.customer) },
            { label: 'Delete customer', icon: Trash2, danger: true, run: () => handleDeleteCustomer(actionMenu.customer) }
          ].map(({ label, icon: Icon, danger, run }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                setActionMenu(null);
                run();
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${danger ? 'text-rose-600 hover:bg-rose-50' : 'text-slate-700 hover:bg-orange-50 hover:text-[#155da8]'}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          ))}
        </div>,
        document.body
      )}

      {/* --- MODAL 1: RECORD RECEIPT MODAL --- */}
      <ReceiptModal
        isOpen={!!selectedCustomerForReceipt}
        onClose={() => setSelectedCustomerForReceipt(null)}
        customer={selectedCustomerForReceipt}
      />

      <ClientInvoiceModal
        isOpen={!!selectedCustomerForInvoice}
        onClose={() => setSelectedCustomerForInvoice(null)}
        client={selectedCustomerForInvoice}
      />

      {/* --- MODAL 2: QUOTATION MODAL --- */}
      <QuotationPDFModal
        isOpen={!!selectedCustomerForQuote}
        onClose={() => setSelectedCustomerForQuote(null)}
        quotationData={selectedCustomerForQuote}
      />

      {/* --- MODAL 3: WHATSAPP CLOUD API MODAL --- */}
      <WhatsAppMessageModal
        isOpen={!!selectedCustomerForWhatsApp}
        onClose={() => setSelectedCustomerForWhatsApp(null)}
        recipient={selectedCustomerForWhatsApp ? {
          ...selectedCustomerForWhatsApp,
          name: selectedCustomerForWhatsApp.name,
          companyName: selectedCustomerForWhatsApp.companyName,
          phone: selectedCustomerForWhatsApp.phone,
          dueAmount: (selectedCustomerForWhatsApp.pendingOutstanding || 0) + (selectedCustomerForWhatsApp.amcDueAmount || 0),
          recordId: selectedCustomerForWhatsApp.id,
          recordType: 'customer'
        } : {}}
        recordType="customer"
      />

      {/* --- MODAL 4: CUSTOMER 360 PROFILE VIEW --- */}
      {viewingProfileCustomer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 z-50 animate-in fade-in duration-150">
          <div className="bg-white text-slate-800 w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-[#155da8] border-b-[3px] border-orange-500 text-white px-6 py-4 flex items-center justify-between">
              <div className="min-w-0">
                <div>
                  <h3 className="font-bold text-lg text-white truncate">
                    {viewingProfileCustomer.companyName}
                  </h3>
                  <p className="text-xs text-blue-100 font-mono">
                    ID: {viewingProfileCustomer.customerId} â€¢ Status: {viewingProfileCustomer.status || 'Active'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingProfileCustomer(null)}
                className="ml-3 shrink-0 rounded-lg p-2 hover:bg-white/10 text-white/80 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
              {/* Financial snapshot grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 bg-orange-50 rounded-2xl border border-orange-100 text-center">
                  <p className="text-[11px] text-orange-700 font-semibold uppercase tracking-wider">Total Orders</p>
                  <p className="text-lg font-bold font-mono text-[#155da8] mt-1">
                    &#8377;{Number(viewingProfileCustomer.totalOrdersValue || 0).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Pending Dues</p>
                  <p className="text-lg font-bold font-mono text-rose-700 mt-1">
                    &#8377;{Number((viewingProfileCustomer.pendingOutstanding || 0) + (viewingProfileCustomer.amcDueAmount || 0)).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="p-3.5 bg-blue-50 rounded-xl border border-blue-100 text-center">
                  <p className="text-[10px] text-blue-700 font-semibold uppercase tracking-wider">AMC Status</p>
                  <p className="text-sm font-bold text-[#155da8] mt-1">
                    {viewingProfileCustomer.amcStatus || 'Active Platinum'}
                  </p>
                </div>
              </div>

              {/* Key details */}
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4 text-xs">
                <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-slate-400 font-medium">Contact Person:</span>
                  <span className="font-semibold text-slate-800">{viewingProfileCustomer.name || '-'}</span>
                </div>
                <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-slate-400 font-medium">Phone Number:</span>
                  <a href={`tel:${viewingProfileCustomer.phone}`} className="font-mono font-semibold text-orange-600">
                    {viewingProfileCustomer.phone || '-'}
                  </a>
                </div>
                <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-slate-400 font-medium">Email Address:</span>
                  <span className="font-medium text-slate-700">{viewingProfileCustomer.email || '-'}</span>
                </div>
                <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-slate-400 font-medium">Location / City:</span>
                  <span className="font-medium text-slate-700">{viewingProfileCustomer.city || '-'}, {viewingProfileCustomer.state || 'Tamil Nadu'}</span>
                </div>
                <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-slate-400 font-medium">GSTIN:</span>
                  <span className="font-mono font-semibold text-slate-700">{viewingProfileCustomer.gstin || '33AABCH1234F1Z5'}</span>
                </div>
                <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-slate-400 font-medium">Active Software Deployments:</span>
                  <span className="font-semibold text-slate-800">
                    {Array.isArray(viewingProfileCustomer.activeProducts) 
                      ? viewingProfileCustomer.activeProducts.join(', ') 
                      : (viewingProfileCustomer.activeProducts || 'Harix ERP')}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 bg-white border-t border-slate-200 flex items-center justify-between">
              <button
                onClick={() => {
                  const cust = viewingProfileCustomer;
                  setViewingProfileCustomer(null);
                  setSelectedCustomerForReceipt(cust);
                }}
                className="px-4 py-2 bg-[#155da8] hover:bg-[#104b89] text-white text-xs font-bold rounded-lg transition flex items-center space-x-1.5"
              >
                <CreditCard className="w-4 h-4 text-orange-300" />
                <span>Record Receipt</span>
              </button>

              <button
                onClick={() => setViewingProfileCustomer(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchCustomerView;
