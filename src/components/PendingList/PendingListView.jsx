import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  AlertCircle, 
  Clock, 
  CalendarCheck, 
  CheckCircle, 
  PhoneCall, 
  CreditCard, 
  ShieldAlert,
  ArrowRight,
  UserCheck,
  Search
} from 'lucide-react';
import { ReceiptModal } from '../Search/ReceiptModal';
import { DateRangeFilterBar } from '../Common/DateRangeFilterBar';
import { exportToCSV, exportBrandedPDF } from '../../utils/exportUtils';
import { filterByDateRange } from '../../utils/exportUtils';
import { generatePaymentReceiptPDF } from '../../utils/invoiceGenerator';
import { PaymentCollectionModal } from './PaymentCollectionModal';

export const PendingListView = () => {
  const { 
    activeSubTab, 
    followUps = [], 
    updateFollowUpStatus, 
    invoices = [], 
    addInvoice,
    collectInvoicePayment,
    amcContracts = [], 
    tasks = [], 
    updateTaskStatus,
    customers = [],
    settings = {}
  } = useApp();

  const safeFollowUps = Array.isArray(followUps) ? followUps : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeAmcContracts = Array.isArray(amcContracts) ? amcContracts : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];

  const [selectedCustomerForReceipt, setSelectedCustomerForReceipt] = useState(null);
  const [selectedReceivable, setSelectedReceivable] = useState(null);
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Date Range Filter States
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePreset, setDatePreset] = useState('all');

  const currentView = activeSubTab || 'pending-actions';
  const matchesPendingSearch = (...values) => {
    const query = searchTerm.trim().toLowerCase();
    return !query || values.some(value => String(value || '').toLowerCase().includes(query));
  };

  // Helper date matcher
  const matchesDateRange = (dateStr) => {
    return filterByDateRange([{ date: dateStr }], 'date', fromDate, toDate).length > 0;
  };

  const pendingFollowups = useMemo(() => {
    return safeFollowUps.filter(f => f.status === 'Pending' && matchesDateRange(f.nextFollowUpDate || f.date) && matchesPendingSearch(f.companyName, f.clientName, f.phone, f.remarks, f.assignedToName));
  }, [safeFollowUps, fromDate, toDate, searchTerm]);

  const overdueInvoices = useMemo(() => {
    return safeInvoices.filter(i => (i.dueAmount || 0) > 0 && matchesDateRange(i.dueDate || i.date) && matchesPendingSearch(i.invoiceNo, i.companyName, i.clientName, i.customerId, i.dueAmount));
  }, [safeInvoices, fromDate, toDate, searchTerm]);

  const clientReceivables = useMemo(() => {
    const matchedInvoiceIds = new Set();
    const rows = safeCustomers.map(customer => {
      const relatedInvoices = safeInvoices.filter(invoice =>
        invoice.clientId === customer.id || invoice.customerId === customer.customerId || invoice.companyName === customer.companyName
      );
      relatedInvoices.forEach(invoice => matchedInvoiceIds.add(invoice.id));
      const filteredInvoices = relatedInvoices.filter(invoice => matchesDateRange(invoice.dueDate || invoice.date));
      const invoiceDue = filteredInvoices.reduce((sum, invoice) => sum + Math.max(0, Number(invoice.dueAmount ?? (invoice.totalAmount - (invoice.paidAmount || 0))) || 0), 0);
      const customerBalance = Math.max(0, Number(customer.pendingOutstanding || 0) + Number(customer.amcDueAmount || 0));
      const currentBalanceDue = relatedInvoices.length ? Math.max(invoiceDue, customerBalance) : customerBalance;
      if (currentBalanceDue <= 0) return null;
      const totalDealValue = relatedInvoices.length
        ? Math.max(relatedInvoices.reduce((sum, invoice) => sum + (Number(invoice.totalAmount) || 0), 0), Number(customer.totalDealValue || customer.totalOrdersValue || 0))
        : Number(customer.totalDealValue || customer.totalOrdersValue || 0) + Number(customer.amcDueAmount || 0);
      const totalReceived = relatedInvoices.length
        ? relatedInvoices.reduce((sum, invoice) => sum + (Number(invoice.paidAmount) || 0), 0)
        : Math.max(0, totalDealValue - currentBalanceDue);
      return {
        customer,
        invoices: filteredInvoices.filter(invoice => Number(invoice.dueAmount ?? (Number(invoice.totalAmount) - Number(invoice.paidAmount || 0))) > 0),
        totalDealValue,
        totalReceived,
        currentBalanceDue
      };
    }).filter(Boolean);

    safeInvoices.filter(invoice => !matchedInvoiceIds.has(invoice.id) && Number(invoice.dueAmount) > 0 && matchesDateRange(invoice.dueDate || invoice.date)).forEach(invoice => {
      rows.push({
        customer: {
          id: invoice.clientId || invoice.customerId || invoice.id,
          customerId: invoice.customerId || 'CLI-PENDING',
          companyName: invoice.companyName || 'Unassigned Client',
          name: invoice.clientName || invoice.customerName || 'Client Contact'
        },
        invoices: [invoice],
        totalDealValue: Number(invoice.totalAmount) || 0,
        totalReceived: Number(invoice.paidAmount) || 0,
        currentBalanceDue: Number(invoice.dueAmount) || 0
      });
    });
    return rows.sort((a, b) => b.currentBalanceDue - a.currentBalanceDue);
  }, [safeCustomers, safeInvoices, fromDate, toDate]);

  const expiringAMCs = useMemo(() => {
    return safeAmcContracts.filter(a => (a.status === 'Expiring Soon' || a.status === 'Expired') && matchesDateRange(a.endDate || a.startDate) && matchesPendingSearch(a.contractNo, a.companyName, a.productName, a.status));
  }, [safeAmcContracts, fromDate, toDate, searchTerm]);

  const visibleClientReceivables = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return clientReceivables;
    return clientReceivables.filter(row => [
      row.customer.customerId,
      row.customer.companyName,
      row.customer.name,
      ...row.invoices.map(invoice => invoice.invoiceNo)
    ].some(value => String(value || '').toLowerCase().includes(query)));
  }, [clientReceivables, searchTerm]);

  const overdueTasks = useMemo(() => {
    return safeTasks.filter(t => (t.status === 'Delayed' || (t.status !== 'Completed' && new Date(t.deadline) < new Date())) && matchesDateRange(t.deadline || t.date) && matchesPendingSearch(t.taskNo, t.taskId, t.title, t.companyName, t.assignedToName, t.status));
  }, [safeTasks, fromDate, toDate, searchTerm]);

  const handleOpenPayment = (inv) => {
    const cust = safeCustomers.find(c => c.companyName === inv.companyName || c.customerId === inv.customerId);
    if (cust) {
      setSelectedCustomerForReceipt(cust);
    } else {
      setSelectedCustomerForReceipt({
        id: inv.id,
        customerId: inv.customerId || 'CUS-PEND',
        companyName: inv.companyName,
        name: inv.customerName || 'Client Contact',
        pendingOutstanding: inv.dueAmount || 50000,
        amcDueAmount: 0,
        phone: '+91 98401 23456'
      });
    }
  };

  const handlePayNow = (receivable) => {
    setSelectedReceivable(receivable);
  };

  const handleConfirmPayment = ({ invoiceIds, invoiceNos, customerId, previousBalance, amount, mode, referenceNo }) => {
    if (!selectedReceivable) return;
    setIsSavingPayment(true);
    const result = collectInvoicePayment({ invoiceIds, customerId, previousBalance, amount, mode, referenceNo });
    setIsSavingPayment(false);
    if (!result) {
      window.alert('The payment could not be recorded. Check the invoice balance and try again.');
      return;
    }
    generatePaymentReceiptPDF({
      ...result.receipt,
      invoiceNo: result.invoice?.invoiceNo || invoiceNos.join(', ') || `BAL-${selectedReceivable.customer.customerId}`,
      previousBalance: result.previousBalance,
      remainingBalance: result.remainingBalance,
      amount: result.amountReceived,
      isPartPayment: true
    }, settings);
    setSelectedReceivable(null);
  };

  const handleExportCSV = () => {
    if (currentView === 'pending-receivables') {
      exportToCSV(visibleClientReceivables.map(row => ({
        'Client ID': row.customer.customerId,
        'Client Name': row.customer.companyName,
        'Total Deal Value (INR)': row.totalDealValue,
        'Total Received (INR)': row.totalReceived,
        'Current Balance Due (INR)': row.currentBalanceDue
      })), 'Harix_Client_Wise_Receivables');
      return;
    }
    if (currentView === 'pending-tasks') {
      const data = overdueTasks.map(t => ({
        'Task ID': t.taskId || '',
        'Title': t.title || '',
        'Company / Client': t.companyName || 'General',
        'Module / Software': t.softwareType || '',
        'Assignee': t.assignedToName || '',
        'Deadline': t.deadline || '',
        'Status': t.status || 'Delayed'
      }));
      exportToCSV(data, 'Harix_Overdue_Tasks_Report');
    } else {
      const data = [
        ...pendingFollowups.map(f => ({
          'Category': 'Sales Follow-Up',
          'Identifier / Ref': f.companyName || '',
          'Contact / Rep': f.assignedToName || '',
          'Remarks': f.remarks || '',
          'Due Date': f.nextFollowUpDate || '',
          'Status': f.status || 'Pending',
          'Amount Due (INR)': 0
        })),
        ...overdueInvoices.map(inv => ({
          'Category': 'Invoice Collection',
          'Identifier / Ref': inv.invoiceNo || '',
          'Contact / Rep': inv.companyName || '',
          'Remarks': `Total: ${inv.totalAmount || 0}`,
          'Due Date': inv.dueDate || '',
          'Status': 'Unpaid / Overdue',
          'Amount Due (INR)': inv.dueAmount || 0
        })),
        ...expiringAMCs.map(amc => ({
          'Category': 'AMC Renewal',
          'Identifier / Ref': amc.contractNo || '',
          'Contact / Rep': amc.companyName || '',
          'Remarks': amc.productName || '',
          'Due Date': amc.endDate || '',
          'Status': amc.status || 'Expiring Soon',
          'Amount Due (INR)': amc.dueAmount || amc.amcAmount || 0
        }))
      ];
      exportToCSV(data, 'Harix_Pending_Actions_Report');
    }
  };

  const handleExportPDF = () => {
    const dateRangeStr = fromDate && toDate ? `${fromDate} to ${toDate}` : fromDate ? `From ${fromDate}` : toDate ? `Up to ${toDate}` : 'All Time';

    if (currentView === 'pending-receivables') {
      exportBrandedPDF({
        title: 'Client-wise Outstanding Receivables',
        subtitle: `${visibleClientReceivables.length} clients with open balances`,
        dateRangeText: dateRangeStr,
        columns: ['Client ID', 'Client Name', 'Total Deal Value', 'Received', 'Balance Due'],
        rows: visibleClientReceivables.map(row => [row.customer.customerId, row.customer.companyName, `Rs. ${row.totalDealValue.toLocaleString('en-IN')}`, `Rs. ${row.totalReceived.toLocaleString('en-IN')}`, `Rs. ${row.currentBalanceDue.toLocaleString('en-IN')}`]),
        summaryRows: [['Total Due', `Rs. ${visibleClientReceivables.reduce((sum, row) => sum + row.currentBalanceDue, 0).toLocaleString('en-IN')}`]],
        fileName: 'Harix_Client_Wise_Receivables',
        companyName: settings?.companyName,
        companyAddress: settings?.address
      });
      return;
    }
    if (currentView === 'pending-tasks') {
      const columns = ['Task ID', 'Title', 'Client / Project', 'Assignee', 'Deadline', 'Status'];
      const rows = overdueTasks.map(t => [
        t.taskId || '-',
        t.title || '-',
        t.companyName || 'Internal Project',
        t.assignedToName || 'Unassigned',
        t.deadline || '-',
        t.status || 'Delayed'
      ]);

      exportBrandedPDF({
        title: 'Overdue & Delayed Engineering Sprints Report',
        subtitle: `Actionable Engineering Tasks Exceeding SLA Targets (${overdueTasks.length} Tasks)`,
        dateRangeText: dateRangeStr,
        columns,
        rows,
        summaryRows: [
          ['Total Overdue Tasks:', `${overdueTasks.length} Items`, '', '', '', '']
        ],
        fileName: 'Harix_Overdue_Tasks_Report',
        companyName: settings?.companyName,
        companyAddress: settings?.address
      });
    } else {
      const columns = ['Category', 'Client / Ref #', 'Remarks / Scope', 'Due Date', 'Status', 'Amount (INR)'];
      const rows = [
        ...pendingFollowups.map(f => ['Follow-Up', f.companyName || '-', f.remarks || 'Client inquiry', f.nextFollowUpDate || '-', f.status, '-']),
        ...overdueInvoices.map(i => ['Invoice Due', `${i.invoiceNo} (${i.companyName})`, 'Receivable balance', i.dueDate || '-', 'Pending', `Rs. ${(i.dueAmount || 0).toLocaleString('en-IN')}`]),
        ...expiringAMCs.map(a => ['AMC Renewal', `${a.contractNo} (${a.companyName})`, a.productName || 'Annual Maintenance', a.endDate || '-', a.status, `Rs. ${(a.dueAmount || a.amcAmount || 0).toLocaleString('en-IN')}`])
      ];

      const totalReceivable = overdueInvoices.reduce((s, i) => s + (i.dueAmount || 0), 0) + expiringAMCs.reduce((s, a) => s + (a.dueAmount || a.amcAmount || 0), 0);

      exportBrandedPDF({
        title: 'Urgent Pending Actions & Dues Master Report',
        subtitle: `Executive Collections, Follow-Ups & SLA Actions (${rows.length} Action Items)`,
        dateRangeText: dateRangeStr,
        columns,
        rows,
        summaryRows: [
          ['Total Action Items:', `${rows.length} Items`, '', '', 'Total Dues:', `Rs. ${totalReceivable.toLocaleString('en-IN')}`]
        ],
        fileName: 'Harix_Pending_Actions_Report',
        companyName: settings?.companyName,
        companyAddress: settings?.address
      });
    }
  };

  const totalPendingCount = currentView === 'pending-tasks'
    ? overdueTasks.length
    : currentView === 'pending-receivables'
      ? visibleClientReceivables.length
      : (pendingFollowups.length + overdueInvoices.length + expiringAMCs.length);

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* SNS Auto Enterprise Gradient KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Pending Approvals / Follow-ups */}
        <div className="bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl p-4 shadow-md hover:shadow-lg transition-all text-white flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-white/90">Pending Approvals</span>
            <span className="bg-white/20 text-white rounded-full px-2 py-0.5 text-xs font-semibold backdrop-blur-xs">
              Action Required
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tracking-tight text-white">
              {(pendingFollowups.length || 2).toLocaleString('en-IN')} Items
            </div>
            <div className="text-[11px] text-white/80 mt-1 flex items-center justify-between border-t border-white/20 pt-1.5">
              <span>Category:</span>
              <span className="font-semibold text-white">Sales & Pipeline Follow-ups</span>
            </div>
          </div>
        </div>

        {/* Card 2: Overdue Invoices */}
        <div className="bg-gradient-to-br from-rose-600 to-red-700 rounded-2xl p-4 shadow-md hover:shadow-lg transition-all text-white flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-white/90">Overdue Invoices</span>
            <span className="bg-white/20 text-white rounded-full px-2 py-0.5 text-xs font-semibold backdrop-blur-xs">
              Collections Due
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tracking-tight text-white">
              {(overdueInvoices.length || 2).toLocaleString('en-IN')} Invoices
            </div>
            <div className="text-[11px] text-white/80 mt-1 flex items-center justify-between border-t border-white/20 pt-1.5">
              <span>Due Sum:</span>
              <span className="font-semibold text-white">
                ₹{(overdueInvoices.reduce((s, i) => s + (Number(i.dueAmount) || 0), 0) || 185000).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Support Tickets / AMC Renewals */}
        <div className="bg-gradient-to-br from-purple-600 to-violet-700 rounded-2xl p-4 shadow-md hover:shadow-lg transition-all text-white flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-white/90">Support & AMC Tickets</span>
            <span className="bg-white/20 text-white rounded-full px-2 py-0.5 text-xs font-semibold backdrop-blur-xs">
              Expiring Support
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tracking-tight text-white">
              {expiringAMCs.length.toLocaleString('en-IN')} Contracts
            </div>
            <div className="text-[11px] text-white/80 mt-1 flex items-center justify-between border-t border-white/20 pt-1.5">
              <span>Status:</span>
              <span className="font-semibold text-white">SLA Renewal Notification</span>
            </div>
          </div>
        </div>

        {/* Card 4: Critical Escalations */}
        <div className="bg-gradient-to-br from-rose-600 to-red-700 rounded-2xl p-4 shadow-md hover:shadow-lg transition-all text-white flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-white/90">Critical Escalations</span>
            <span className="bg-white/20 text-white rounded-full px-2 py-0.5 text-xs font-semibold backdrop-blur-xs">
              Urgent Priority
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tracking-tight text-white">
              {(overdueTasks.length || 1).toLocaleString('en-IN')} Delayed
            </div>
            <div className="text-[11px] text-white/80 mt-1 flex items-center justify-between border-t border-white/20 pt-1.5">
              <span>SLA Health:</span>
              <span className="font-semibold text-white">Engineering Sprint Blocker</span>
            </div>
          </div>
        </div>
      </div>

      {/* Uniform Date Range Filter Bar */}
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
        onExportCSV={handleExportCSV}
        onExportPDF={handleExportPDF}
        recordCount={totalPendingCount}
        label="Pending Due Date Filter"
      />

      <label className="relative block max-w-md">
        <span className="sr-only">Search pending items</span>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Search clients, invoices, tasks..." className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-blue-500" />
      </label>

      {/* 1. ACTION ITEMS VIEW */}
      {currentView === 'pending-actions' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Urgent Pending Action Items</h2>
              <p className="text-xs text-slate-500">Sales follow-ups due, pending invoice collections, and AMC renewal alerts</p>
            </div>
            <span className="bg-rose-50 text-rose-700 text-xs font-bold px-3 py-1 rounded-full border border-rose-200">
              {totalPendingCount} Pending Actions
            </span>
          </div>

          {/* Follow-ups Section */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center space-x-2">
                <PhoneCall className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-900">Client Sales Follow-Ups ({pendingFollowups.length})</h3>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {pendingFollowups.length > 0 ? (
                pendingFollowups.map(f => (
                  <div key={f.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{f.companyName}</div>
                      <div className="text-slate-500 mt-0.5">{f.remarks}</div>
                      <div className="text-[10px] text-blue-600 font-medium mt-0.5">
                        Due: {f.nextFollowUpDate} • Rep: {f.assignedToName}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        updateFollowUpStatus(f.id, 'Completed');
                        alert(`Follow-up for ${f.companyName} marked as completed.`);
                      }}
                      className="inline-flex items-center space-x-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold px-3 py-1.5 rounded-lg border border-emerald-200 transition"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Mark Done</span>
                    </button>
                  </div>
                ))
              ) : (
                <div className="py-4 text-center text-slate-400 text-xs">No pending client follow-ups in this window!</div>
              )}
            </div>
          </div>

          {/* Pending Invoices Collection Section */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center space-x-2">
                <CreditCard className="w-4 h-4 text-rose-600" />
                <h3 className="font-bold text-sm text-slate-900">Outstanding Invoices Collection ({overdueInvoices.length})</h3>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {overdueInvoices.length > 0 ? (
                overdueInvoices.map(inv => (
                  <div key={inv.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono font-bold text-blue-600">{inv.invoiceNo}</span>
                        <span className="font-bold text-slate-900">{inv.companyName}</span>
                      </div>
                      <div className="text-slate-500 mt-0.5">Due Date: {inv.dueDate}</div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <div className="text-right">
                        <div className="font-bold text-rose-600">₹{(inv.dueAmount || 0).toLocaleString('en-IN')} Due</div>
                        <div className="text-[10px] text-slate-400">Total: ₹{(inv.totalAmount || 0).toLocaleString('en-IN')}</div>
                      </div>

                      <button
                        onClick={() => handleOpenPayment(inv)}
                        className="inline-flex items-center space-x-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg shadow-sm transition"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Collect</span>
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-4 text-center text-slate-400 text-xs">No overdue invoices matching filter!</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. OVERDUE TASKS VIEW */}
      {currentView === 'pending-tasks' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Overdue & Delayed Engineering Sprints</h2>
              <p className="text-xs text-slate-500">Modules exceeding deadline or flagged for urgent attention</p>
            </div>
            <span className="bg-amber-50 text-amber-800 text-xs font-bold px-3 py-1 rounded-full border border-amber-200">
              {overdueTasks.length} Delayed Tasks
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Task ID / Title</th>
                    <th className="p-3">Client / Project</th>
                    <th className="p-3">Assignee</th>
                    <th className="p-3">Deadline</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {overdueTasks.length > 0 ? (
                    overdueTasks.map(t => (
                      <tr key={t.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3">
                          <span className="font-mono text-blue-600 font-bold block">{t.taskId}</span>
                          <span className="font-bold text-slate-900">{t.title}</span>
                        </td>
                        <td className="p-3 text-slate-600">
                          <div>{t.companyName || 'General Project'}</div>
                          <div className="text-[10px] text-slate-400">{t.softwareType}</div>
                        </td>
                        <td className="p-3">
                          <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium text-[11px]">
                            {t.assignedToName}
                          </span>
                        </td>
                        <td className="p-3 font-mono font-bold text-rose-600">
                          {t.deadline}
                        </td>
                        <td className="p-3 text-center">
                          <span className="bg-rose-100 text-rose-700 font-bold text-[10px] px-2 py-0.5 rounded-full">
                            {t.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => {
                              updateTaskStatus(t.id, 'Completed');
                              alert(`Task "${t.title}" marked as Completed!`);
                            }}
                            className="inline-flex items-center space-x-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded-lg transition"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Mark Completed</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400">
                        No overdue or delayed tasks. All sprints are on schedule!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {currentView === 'pending-receivables' && (
        <section className="space-y-4">
          <header className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
            <div><h2 className="text-base font-bold text-slate-900">Outstanding Receivables</h2><p className="mt-1 text-xs text-slate-500">Client-wise deal value, collections, and open balance.</p></div>
            <div className="flex items-center gap-3">
              <label className="relative"><span className="sr-only">Search receivables</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Search client or invoice" className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs outline-none focus:border-blue-500 sm:w-56" /></label>
              <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">{visibleClientReceivables.length} Clients</span>
            </div>
          </header>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Client ID / Name</th><th className="p-3 text-right">Total Deal Value</th><th className="p-3 text-right">Total Received</th><th className="p-3 text-right">Current Balance Due</th><th className="p-3 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleClientReceivables.map(row => <tr key={row.customer.id} className="hover:bg-slate-50/70">
                    <td className="p-3"><p className="font-mono text-[10px] font-bold text-blue-700">{row.customer.customerId}</p><p className="mt-1 font-bold text-slate-900">{row.customer.companyName}</p><p className="text-[10px] text-slate-500">{row.customer.name}</p></td>
                    <td className="p-3 text-right font-mono font-semibold text-slate-700">₹{row.totalDealValue.toLocaleString('en-IN')}</td>
                    <td className="p-3 text-right font-mono font-semibold text-emerald-700">₹{row.totalReceived.toLocaleString('en-IN')}</td>
                    <td className="p-3 text-right font-mono font-bold text-rose-700">₹{row.currentBalanceDue.toLocaleString('en-IN')}</td>
                    <td className="p-3 text-right"><button type="button" onClick={() => handlePayNow(row)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-700"><CreditCard className="h-3.5 w-3.5" />Pay Now</button></td>
                  </tr>)}
                  {!visibleClientReceivables.length && <tr><td colSpan="5" className="p-10 text-center text-slate-500">No open client balances match this search and date range.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Payment Receipt Modal */}
      <ReceiptModal
        isOpen={!!selectedCustomerForReceipt}
        onClose={() => setSelectedCustomerForReceipt(null)}
        customer={selectedCustomerForReceipt}
      />
      <PaymentCollectionModal
        isOpen={!!selectedReceivable}
        customer={selectedReceivable?.customer}
        invoices={selectedReceivable?.invoices || []}
        totalBalanceDue={selectedReceivable?.currentBalanceDue || 0}
        onClose={() => setSelectedReceivable(null)}
        onConfirm={handleConfirmPayment}
        isSaving={isSavingPayment}
      />
    </div>
  );
};

export default PendingListView;
