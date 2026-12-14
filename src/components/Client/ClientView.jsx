import React, { useState, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { 
  Users, 
  Search, 
  Building2, 
  Phone, 
  Mail, 
  FileText, 
  CreditCard, 
  Eye, 
  Edit3, 
  Trash2, 
  CheckCircle, 
  Download, 
  ShieldCheck, 
  Layers, 
  MapPin, 
  DollarSign, 
  X,
  ExternalLink,
  AlertCircle,
  ArrowRight,
  List,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  Receipt,
  MessageCircle,
  MoreVertical
} from 'lucide-react';
import { exportToExcel, exportToCSV, exportBrandedPDF } from '../../utils/exportUtils';
import { filterByDateRange } from '../../utils/exportUtils';
import { DateRangeFilterBar } from '../Common/DateRangeFilterBar';
import { ReceiptModal } from '../Search/ReceiptModal';
import { ClientInvoiceModal } from './ClientInvoiceModal';
import { WhatsAppMessageModal } from '../WhatsApp/WhatsAppMessageModal';
import { getCustomerBalance } from '../../utils/customerBalance';
import activeClientsIcon from '../../../assets/Active clients/Blue Group Add User Icon.png';
import receivablesIcon from '../../../assets/Active clients/Outstanding Receivables Icon.png';
import activeContractsIcon from '../../../assets/Active clients/Active Contracts Dashboard Icon.png';
import collectionsIcon from '../../../assets/Active clients/Collections Received Icon.png';

export const ClientView = () => {
  const { 
    customers = [], 
    invoices = [],
    receipts = [],
    updateCustomer, 
    deleteCustomer, 
    productList = [], 
    amcContracts = [], 
    activeSubTab, 
    navigateTo,
    settings = {},
    currentUser,
    appDataLoadedForUser
  } = useApp();

  const safeCustomers = Array.isArray(customers) ? customers : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeReceipts = Array.isArray(receipts) ? receipts : [];
  const safeProducts = Array.isArray(productList) ? productList : [];
  const safeAmc = Array.isArray(amcContracts) ? amcContracts : [];
  const activeCustomers = safeCustomers.filter(customer => !customer.status || customer.status === 'Active');
  const activeContracts = safeAmc.filter(contract => contract.status === 'Active');
  const clientLinkedReceipts = safeReceipts.filter(receipt => safeCustomers.some(customer => {
    const customerReferences = [customer.id, customer.customerId, customer.companyName, customer.name]
      .map(value => String(value || '').trim().toLowerCase())
      .filter(Boolean);
    const receiptReferences = [receipt.customerId, receipt.customerRecordId, receipt.companyName, receipt.customerName]
      .map(value => String(value || '').trim().toLowerCase())
      .filter(Boolean);
    return receiptReferences.some(reference => customerReferences.includes(reference));
  }));

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [productFilter, setProductFilter] = useState('ALL');

  // Date Range Filter State
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePreset, setDatePreset] = useState('all');

  // Toggle between Table View and Card List View
  const [viewMode, setViewMode] = useState('table'); // 'table' or 'cards'
  const activeViewMode = viewMode;

  // Modals
  const [editingClient, setEditingClient] = useState(null);
  const [viewingProfile, setViewingProfile] = useState(null);
  const [selectedClientForInvoice, setSelectedClientForInvoice] = useState(null);
  const [selectedCustomerForReceipt, setSelectedCustomerForReceipt] = useState(null);
  const [selectedCustomerForWhatsApp, setSelectedCustomerForWhatsApp] = useState(null);
  const [clientToDelete, setClientToDelete] = useState(null);
  const [openClientActionsId, setOpenClientActionsId] = useState(null);
  const [clientActionMenuPosition, setClientActionMenuPosition] = useState(null);

  // Ref for horizontal carousel
  const carouselRef = useRef(null);

  const scrollCarousel = (direction) => {
    if (carouselRef.current) {
      const scrollAmount = direction === 'left' ? -380 : 380;
      carouselRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editingClient) return;
    updateCustomer(editingClient.id, editingClient);
    setEditingClient(null);
  };

  const confirmDeleteClient = () => {
    if (clientToDelete) {
      deleteCustomer(clientToDelete.id);
      setClientToDelete(null);
    }
  };

  const handleExportClients = (format = 'excel') => {
    const data = filteredClients.map(c => {
      const clientDues = getCustomerBalance(c, safeInvoices, safeReceipts).totalDue;
      return {
        'Customer ID': c.customerId,
        'Company Name': c.companyName,
        'Contact Person': c.name,
        'Phone': c.phone,
        'Email': c.email,
        'Total Branches': Number(c.branches || c.totalBranches) || 0,
        'Active Software': (c.activeProducts || []).join(', '),
        'Active AMC Plan': c.amcPlan || '',
        'AMC Expiry': c.amcExpiry || '',
        'Converted From Enquiry': c.convertedFromEnquiry || '',
        'Conversion Date': c.convertedDate || c.createdAt,
        'Total Project Value (INR)': c.totalOrdersValue || 0,
        'Ledger Outstanding Due (INR)': clientDues,
        'Status': c.status || 'Active'
      };
    });

    if (format === 'excel') exportToExcel(data, 'Harix_Clients_Directory');
    else exportToCSV(data, 'Harix_Clients_Directory');
  };

  const handleExportPDF = () => {
    const columns = ['Client ID', 'Company Name', 'Contact Person', 'Phone', 'Active Software', 'Contract Val (INR)', 'Outstanding (INR)', 'Status'];
    const rows = filteredClients.map(c => [
      c.customerId || '-',
      c.companyName || '-',
      c.name || '-',
      c.phone || '-',
      (Array.isArray(c.activeProducts) ? c.activeProducts : [c.activeProducts].filter(Boolean)).join(', ') || '-',
      `Rs. ${(Number(c.totalOrdersValue) || 0).toLocaleString('en-IN')}`,
      `Rs. ${getCustomerBalance(c, safeInvoices, safeReceipts).totalDue.toLocaleString('en-IN')}`,
      c.status || ''
    ]);

    const totalVal = filteredClients.reduce((s, c) => s + (Number(c.totalOrdersValue) || 0), 0);
    const totalDues = filteredClients.reduce((s, c) => s + getCustomerBalance(c, safeInvoices, safeReceipts).totalDue, 0);
    const dateRangeStr = fromDate && toDate ? `${fromDate} to ${toDate}` : fromDate ? `From ${fromDate}` : toDate ? `Up to ${toDate}` : 'All Time';

    exportBrandedPDF({
      title: 'Enterprise Client Master Directory Report',
      subtitle: `Active Client Portfolio, Software Licenses & Account Balances (${filteredClients.length} Records)`,
      dateRangeText: dateRangeStr,
      columns,
      rows,
      summaryRows: [
        ['Total Clients:', `${filteredClients.length} Accounts`, '', '', 'Totals:', `Rs. ${totalVal.toLocaleString('en-IN')}`, `Rs. ${totalDues.toLocaleString('en-IN')}`, '']
      ],
      fileName: 'Harix_Clients_Directory_Report',
      companyName: settings?.companyName,
      companyAddress: settings?.address
    });
  };

  // Filter clients
  const filteredClients = useMemo(() => {
    const dateFiltered = filterByDateRange(safeCustomers, client => client.convertedDate || client.createdAt, fromDate, toDate);
    return dateFiltered.filter(client => {
      const matchesSearch = 
        (client.companyName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.customerId || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.phone || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.address || '').toLowerCase().includes(searchTerm.toLowerCase());

      let matchesStatus = statusFilter === 'ALL' || client.status === statusFilter;
      if (activeSubTab === 'client-active') {
        matchesStatus = client.status === 'Active';
      } else if (activeSubTab === 'client-outstanding') {
        const due = getCustomerBalance(client, safeInvoices, safeReceipts).totalDue;
        matchesStatus = due > 0;
      }

      const matchesProduct = productFilter === 'ALL' || (client.activeProducts || []).includes(productFilter);

      return matchesSearch && matchesStatus && matchesProduct;
    });
  }, [safeCustomers, safeInvoices, safeReceipts, searchTerm, statusFilter, productFilter, activeSubTab, fromDate, toDate]);

  const totalReceivables = safeCustomers.reduce((sum, c) => sum + getCustomerBalance(c, safeInvoices, safeReceipts).totalDue, 0);
  const totalBranchesAll = activeCustomers.reduce((sum, c) => sum + (Number(c.branches || c.totalBranches) || 0), 0);
  const receiptsLoadedFromDatabase = Boolean(currentUser?.id && appDataLoadedForUser === currentUser.id);
  const totalCollections = receiptsLoadedFromDatabase
    ? clientLinkedReceipts.reduce((sum, receipt) => sum + (Number(receipt.amount) || 0), 0)
    : null;
  const activeAmcValue = activeContracts.reduce((sum, contract) => sum + (Number(contract.amcAmount) || 0), 0);

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* 1. Policy Notice: Client Onboarding Protocol Banner */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/80 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-xs">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-600 text-white rounded-xl shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-blue-950 text-sm">Enterprise Client Directory</h3>
            <p className="text-slate-600 text-xs mt-0.5">
              Client profiles are established upon qualifying proposals in CRM. Access full project billing, milestone payments, and invoice reprinting below.
            </p>
          </div>
        </div>

        <button
          onClick={() => navigateTo('crm', 'enquiry-view')}
          className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-xl shadow-sm shadow-blue-600/20 transition flex-shrink-0"
        >
          <span>Go to CRM Leads</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 2. SNS Auto Enterprise Gradient KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Total Active Clients */}
        <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
          <div className="relative z-10 mb-3 flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <img src={activeClientsIcon} alt="" aria-hidden="true" className="h-[72px] w-[72px] shrink-0 object-contain" />
              <span className="text-xs font-bold leading-tight text-[#101828]">Total Active<br />Clients</span>
            </div>
            <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
              Live Accounts
            </span>
          </div>
          <div className="relative z-10">
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              {activeCustomers.length.toLocaleString('en-IN')} Clients
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Installations</span>
              <span className="font-bold text-[#101828]">{totalBranchesAll} Branches</span>
            </div>
          </div>
        </div>

        {/* Card 2: Outstanding Receivables */}
        <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
          <div className="relative z-10 mb-3 flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <img src={receivablesIcon} alt="" aria-hidden="true" className="h-[72px] w-[72px] shrink-0 object-contain" />
              <span className="text-xs font-bold leading-tight text-[#101828]">Outstanding<br />Receivables</span>
            </div>
            <span className="whitespace-nowrap rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-700">
              Due Collections
            </span>
          </div>
          <div className="relative z-10">
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              ₹{(totalReceivables || 0).toLocaleString('en-IN')}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Status</span>
              <span className="text-right font-semibold text-orange-700">Pending invoices & milestones</span>
            </div>
          </div>
        </div>

        {/* Card 3: AMC Active */}
        <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
          <div className="relative z-10 mb-3 flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <img src={activeContractsIcon} alt="" aria-hidden="true" className="h-[72px] w-[72px] shrink-0 object-contain" />
              <span className="text-xs font-bold leading-tight text-[#101828]">AMC Active<br />Contracts</span>
            </div>
            <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
              Annual Support
            </span>
          </div>
          <div className="relative z-10">
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              {activeContracts.length.toLocaleString('en-IN')} Active
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Annual value</span>
              <span className="font-bold text-[#101828]">
                ₹{activeAmcValue.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Collections Received */}
        <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
          <div className="relative z-10 mb-3 flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <img src={collectionsIcon} alt="" aria-hidden="true" className="h-[72px] w-[72px] shrink-0 object-contain" />
              <span className="text-xs font-bold leading-tight text-[#101828]">Collections<br />Received</span>
            </div>
            <span className="whitespace-nowrap rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-700">
              Settled Funds
            </span>
          </div>
          <div className="relative z-10">
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              {receiptsLoadedFromDatabase ? `₹${totalCollections.toLocaleString('en-IN')}` : '—'}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>{receiptsLoadedFromDatabase ? 'Client-linked receipts' : 'Waiting for database'}</span>
              <span className="font-bold text-[#101828]">
                {receiptsLoadedFromDatabase ? clientLinkedReceipts.length.toLocaleString('en-IN') : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2.5 Uniform Date Range Filter & Export Bar */}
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
        onExportCSV={() => handleExportClients('csv')}
        onExportPDF={handleExportPDF}
        recordCount={filteredClients.length}
        label="Client Onboarding Date"
      />

      {/* 3. Search & View Mode Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-1 items-center space-x-2 w-full md:w-auto">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by company, customer ID, contact person..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none font-semibold"
          >
            <option value="ALL">All Clients ({safeCustomers.length})</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive</option>
          </select>

          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none hidden sm:inline"
          >
            <option value="ALL">All Software Suites</option>
            {safeProducts.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center space-x-2">
          {/* Toggle between Table View and Card List View */}
          <div className="flex items-center bg-slate-100 p-1 rounded-2xl">
            <button
              onClick={() => {
                setViewMode('table');
              }}
              aria-label="Table View"
              aria-pressed={activeViewMode === 'table'}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeViewMode === 'table' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table View</span>
            </button>
            <button
              onClick={() => {
                setViewMode('cards');
              }}
              aria-label="Card List View"
              aria-pressed={activeViewMode === 'cards'}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeViewMode === 'cards' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Card List View</span>
            </button>
          </div>

          {/* Carousel Arrows if in Card View */}
          {activeViewMode === 'cards' && (
            <div className="flex items-center space-x-1">
              <button
                onClick={() => scrollCarousel('left')}
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition"
                title="Scroll Left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => scrollCarousel('right')}
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition"
                title="Scroll Right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            onClick={() => handleExportClients('excel')}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition flex items-center space-x-1"
            title="Export Excel"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Excel</span>
          </button>
        </div>
      </div>

      {/* 4. TABLE VIEW */}
      {activeViewMode === 'table' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-visible">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="p-3">Customer ID / Date</th>
                  <th className="p-3">Company & Contact Person</th>
                  <th className="p-3">Branches & Software</th>
                  <th className="p-3 text-right">Orders Value (₹)</th>
                  <th className="p-3 text-right">Outstanding Due (₹)</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-right">Client Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredClients.length > 0 ? (
                  filteredClients.map(client => {
                    const dues = getCustomerBalance(client, safeInvoices, safeReceipts).totalDue;
                    return (
                      <tr key={client.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3">
                          <span className="font-mono font-bold text-teal-700 block">{client.customerId}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{client.convertedDate || client.createdAt}</span>
                        </td>

                        <td className="p-3">
                          <div className="font-bold text-slate-900 text-sm">{client.companyName}</div>
                          <div className="text-[11px] text-slate-600 font-medium">{client.name}</div>
                          <div className="text-[10px] text-slate-400">{client.phone} • {client.email}</div>
                        </td>

                        <td className="p-3">
                          <div className="font-semibold text-slate-800">
                          {(Array.isArray(client.activeProducts) ? client.activeProducts : [client.activeProducts].filter(Boolean)).join(', ') || 'No software assigned'}
                          </div>
                          <div className="text-[11px] text-purple-700 font-semibold mt-0.5">
                            {Number(client.branches || client.totalBranches) || 0} Branches Managed
                          </div>
                        </td>

                        <td className="p-3 text-right font-bold text-slate-900 font-mono text-sm">
                          ₹{(Number(client.totalOrdersValue) || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="p-3 text-right font-mono font-bold">
                          <span className={dues > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600'}>
                            ₹{dues.toLocaleString('en-IN')}
                          </span>
                        </td>

                        <td className="p-3 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            client.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                          }`}>
                            {client.status || 'Active'}
                          </span>
                        </td>

                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* [Invoice] Action Button: Opens comprehensive billing, first/subsequent payments & reprint receipt */}
                            <button
                              onClick={() => setSelectedClientForInvoice(client)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-lg border border-teal-200 font-bold text-[10px] transition shadow-xs"
                              title="[Invoice] Full Project Invoices, Milestone Payments & Receipt Reprint"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Invoice</span>
                            </button>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={(event) => {
                                  if (openClientActionsId === client.id) {
                                    setOpenClientActionsId(null);
                                    setClientActionMenuPosition(null);
                                    return;
                                  }
                                  const rect = event.currentTarget.getBoundingClientRect();
                                  const menuHeight = 220;
                                  const menuWidth = 224;
                                  const top = rect.bottom + menuHeight <= window.innerHeight
                                    ? rect.bottom + 6
                                    : Math.max(8, rect.top - menuHeight - 6);
                                  const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
                                  setClientActionMenuPosition({ top, left });
                                  setOpenClientActionsId(client.id);
                                }}
                                aria-label={`More actions for ${client.companyName}`}
                                aria-expanded={openClientActionsId === client.id}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-orange-50 hover:text-[#a65a00]"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>
                              {openClientActionsId === client.id && clientActionMenuPosition && createPortal(
                                <div style={{ top: clientActionMenuPosition.top, left: clientActionMenuPosition.left }} className="fixed z-[100] w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                  <button onClick={() => { setSelectedCustomerForWhatsApp(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-orange-50"><MessageCircle className="h-4 w-4 text-emerald-600" />WhatsApp Follow-up</button>
                                  <button onClick={() => { setSelectedCustomerForReceipt(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-orange-50"><CreditCard className="h-4 w-4 text-orange-600" />Record Payment</button>
                                  <button onClick={() => { setViewingProfile(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-orange-50"><Eye className="h-4 w-4" />View Profile</button>
                                  <button onClick={() => { setEditingClient(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-orange-50"><Edit3 className="h-4 w-4" />Edit Client</button>
                                  <button onClick={() => { setClientToDelete(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" />Delete Client</button>
                                </div>, document.body
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-slate-400">
                      No active client records found matching search filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. CARD LIST VIEW WITH HORIZONTAL SWIPE / CAROUSEL */}
      {activeViewMode === 'cards' && (
        <div className="space-y-2">
          <div 
            ref={carouselRef}
            className="flex overflow-x-auto space-x-4 pb-4 pt-1 px-1 snap-x snap-mandatory scroll-smooth touch-pan-x cursor-grab active:cursor-grabbing"
          >
            {filteredClients.map(client => {
              const dues = getCustomerBalance(client, safeInvoices, safeReceipts).totalDue;
              return (
                <div 
                  key={client.id}
                  className="snap-start flex-shrink-0 w-[310px] sm:w-[350px] bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-teal-300 transition space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-mono text-[10px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                        {client.customerId}
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 mt-1 line-clamp-1">{client.companyName}</h4>
                      <p className="text-xs text-slate-600 font-medium">{client.name}</p>
                    </div>

                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      client.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {client.status || 'Active'}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 border-t border-b border-slate-100 py-3">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Software Suite:</span>
                      <span className="font-semibold text-slate-800 truncate max-w-[180px]">
                        {(Array.isArray(client.activeProducts) ? client.activeProducts : [client.activeProducts].filter(Boolean)).join(', ') || 'No software assigned'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Branches:</span>
                      <span className="font-bold text-purple-700">{Number(client.branches || client.totalBranches) || 0} Branches</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Total Contract:</span>
                      <strong className="text-slate-900 font-mono">₹{(Number(client.totalOrdersValue) || 0).toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Outstanding Due:</span>
                      <strong className={`font-mono ${dues > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        ₹{dues.toLocaleString('en-IN')}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    {/* [Invoice] Action Button */}
                    <button
                      onClick={() => setSelectedClientForInvoice(client)}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-xs shadow-xs transition"
                      title="[Invoice] Full Project Invoices & Payment Ledger"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>Invoice & Ledger</span>
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenClientActionsId(openClientActionsId === client.id ? null : client.id)}
                        aria-label={`More actions for ${client.companyName}`}
                        aria-expanded={openClientActionsId === client.id}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-orange-50 hover:text-[#a65a00]"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openClientActionsId === client.id && (
                        <div className="absolute bottom-full right-0 z-30 mb-1 w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                          <button onClick={() => { setSelectedCustomerForWhatsApp(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-orange-50"><MessageCircle className="h-4 w-4 text-emerald-600" />WhatsApp Follow-up</button>
                          <button onClick={() => { setSelectedCustomerForReceipt(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-orange-50"><CreditCard className="h-4 w-4 text-orange-600" />Record Payment</button>
                          <button onClick={() => { setViewingProfile(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-orange-50"><Eye className="h-4 w-4" />View Profile</button>
                          <button onClick={() => { setEditingClient(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-orange-50"><Edit3 className="h-4 w-4" />Edit Client</button>
                          <button onClick={() => { setClientToDelete(client); setOpenClientActionsId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" />Delete Client</button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* --- MODAL 1: COMPREHENSIVE CLIENT INVOICE & PAYMENT HISTORY MODAL --- */}
      <ClientInvoiceModal
        isOpen={!!selectedClientForInvoice}
        onClose={() => setSelectedClientForInvoice(null)}
        client={selectedClientForInvoice}
      />

      <ReceiptModal
        isOpen={!!selectedCustomerForReceipt}
        onClose={() => setSelectedCustomerForReceipt(null)}
        customer={selectedCustomerForReceipt}
      />

      {/* --- MODAL 2: CONFIRMATION MODAL FOR DELETE --- */}
      {clientToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="p-2 bg-rose-50 rounded-xl">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-slate-900">Confirm Client Deletion</h3>
            </div>
            <p className="text-xs text-slate-600">
              Are you sure you want to remove <strong>"{clientToDelete.companyName}"</strong> ({clientToDelete.customerId}) from the Client Directory? This action cannot be undone.
            </p>
            <div className="pt-2 flex items-center justify-end space-x-2">
              <button
                onClick={() => setClientToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteClient}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-xs"
              >
                Delete Client
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 3: VIEW PROFILE DRAWER --- */}
      {viewingProfile && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Building2 className="w-5 h-5 text-teal-600" />
                <h3 className="font-bold text-base text-slate-900">{viewingProfile.companyName}</h3>
              </div>
              <button onClick={() => setViewingProfile(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-slate-600">
              <div>Customer ID: <strong className="text-slate-900">{viewingProfile.customerId}</strong></div>
              <div>Primary Contact: <strong className="text-slate-900">{viewingProfile.name}</strong></div>
              <div>Phone: <strong className="text-slate-900">{viewingProfile.phone}</strong></div>
              <div>Email: <strong className="text-slate-900">{viewingProfile.email || '-'}</strong></div>
              <div>Address: <strong className="text-slate-900">{viewingProfile.address || 'Address on file'}</strong></div>
              <div>Total Branches: <strong className="text-slate-900">{Number(viewingProfile.branches || viewingProfile.totalBranches) || 0}</strong></div>
              <div>Active AMC Plan: <strong className="text-teal-700">{viewingProfile.amcPlan || '-'}</strong></div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
              <button
                onClick={() => {
                  const target = viewingProfile;
                  setViewingProfile(null);
                  setSelectedClientForInvoice(target);
                }}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold flex items-center space-x-1"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>View Full Invoice & Ledger</span>
              </button>
              <button
                onClick={() => setViewingProfile(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 4: EDIT CLIENT MODAL --- */}
      {editingClient && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Edit Client Profile</h3>
              <button onClick={() => setEditingClient(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Company Name</label>
                <input
                  type="text"
                  value={editingClient.companyName}
                  onChange={(e) => setEditingClient({ ...editingClient, companyName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={editingClient.name}
                    onChange={(e) => setEditingClient({ ...editingClient, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={editingClient.phone}
                    onChange={(e) => setEditingClient({ ...editingClient, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none font-bold"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Address</label>
                <textarea
                  value={editingClient.address || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, address: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setEditingClient(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WhatsApp Message Modal */}
      <WhatsAppMessageModal 
        isOpen={!!selectedCustomerForWhatsApp}
        onClose={() => setSelectedCustomerForWhatsApp(null)}
        recipient={selectedCustomerForWhatsApp ? {
          ...selectedCustomerForWhatsApp,
          name: selectedCustomerForWhatsApp.name,
          companyName: selectedCustomerForWhatsApp.companyName,
          phone: selectedCustomerForWhatsApp.phone,
          dueAmount: getCustomerBalance(selectedCustomerForWhatsApp, safeInvoices, safeReceipts).totalDue,
          recordId: selectedCustomerForWhatsApp.id,
          recordType: 'customer'
        } : {}}
        recordType="customer"
      />
    </div>
  );
};
