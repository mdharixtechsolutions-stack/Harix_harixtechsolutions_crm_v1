import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  AlertCircle,
  CheckCircle, 
  PhoneCall, 
  CreditCard, 
  Search
} from 'lucide-react';
import { ReceiptModal } from '../Search/ReceiptModal';
import { DateRangeFilterBar } from '../Common/DateRangeFilterBar';
import { exportToCSV, exportBrandedPDF, formatLocalDate } from '../../utils/exportUtils';
import { filterByDateRange } from '../../utils/exportUtils';
import { generatePaymentReceiptPDF } from '../../utils/invoiceGenerator';
import { PaymentCollectionModal } from './PaymentCollectionModal';

export const PendingListView = () => {
  const { 
    activeSubTab, 
    currentUser,
    appDataLoadedForUser,
    appDataLoadErrorForUser,
    followUps = [], 
    updateFollowUpStatus, 
    invoices = [], 
    collectInvoicePayment,
    amcContracts = [], 
    tasks = [], 
    updateTaskStatus,
    customers = [],
    settings = {},
    showToast,
    navigateTo
  } = useApp();

  const databaseReady = Boolean(currentUser?.id && appDataLoadedForUser === currentUser.id);
  const safeFollowUps = databaseReady && Array.isArray(followUps) ? followUps : [];
  const safeInvoices = databaseReady && Array.isArray(invoices) ? invoices : [];
  const safeAmcContracts = Array.isArray(amcContracts) ? amcContracts : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeCustomers = databaseReady && Array.isArray(customers) ? customers : [];

  const [selectedCustomerForReceipt, setSelectedCustomerForReceipt] = useState(null);
  const [selectedReceivable, setSelectedReceivable] = useState(null);
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Date Range Filter States
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePreset, setDatePreset] = useState('all');

  const currentView = activeSubTab || 'pending-actions';
  const todayKey = formatLocalDate(new Date());
  const invoiceBalance = invoice => {
    if (['paid', 'fully paid', 'cancelled', 'canceled', 'void', 'voided'].includes(String(invoice?.status || '').trim().toLowerCase())) return 0;
    const due = invoice?.dueAmount != null
      ? Number(invoice.dueAmount)
      : Number(invoice?.totalAmount || 0) - Number(invoice?.paidAmount || 0);
    return Math.max(0, Number.isFinite(due) ? due : 0);
  };
  const sameValue = (left, right) => left != null && right != null
    && String(left).trim().toLowerCase() === String(right).trim().toLowerCase();
  const invoiceCustomer = invoice => safeCustomers.find(customer =>
    sameValue(invoice.clientId, customer.id)
    || sameValue(invoice.customerId, customer.customerId)
    || sameValue(invoice.customerId, customer.id)
    || (invoice.companyName && sameValue(invoice.companyName, customer.companyName))
  );
  const matchesPendingSearch = (...values) => {
    const query = searchTerm.trim().toLowerCase();
    return !query || values.some(value => String(value || '').toLowerCase().includes(query));
  };

  // Helper date matcher
  const matchesDateRange = (dateStr) => {
    return filterByDateRange([{ date: dateStr }], 'date', fromDate, toDate).length > 0;
  };

  const pendingFollowups = useMemo(() => {
    return safeFollowUps.filter(f => ['pending', 'open'].includes(String(f.status || '').toLowerCase())
      && matchesDateRange(f.nextFollowUpDate || f.date)
      && matchesPendingSearch(f.companyName, f.clientName, f.customerName, f.phone, f.remarks, f.assignedToName));
  }, [safeFollowUps, fromDate, toDate, searchTerm]);

  const overdueInvoices = useMemo(() => {
    return safeInvoices.filter(invoice => {
      const dueDate = String(invoice.dueDate || invoice.date || '').slice(0, 10);
      return invoiceBalance(invoice) > 0
        && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
        && dueDate <= todayKey
        && matchesDateRange(dueDate)
        && matchesPendingSearch(invoice.invoiceNo, invoice.companyName, invoice.clientName, invoice.customerId, invoiceBalance(invoice));
    });
  }, [safeInvoices, fromDate, toDate, searchTerm, todayKey]);

  const clientReceivables = useMemo(() => {
    const hasDateRange = Boolean(fromDate || toDate);
    const rows = safeCustomers.map(customer => {
      const relatedInvoices = safeInvoices.filter(invoice => invoiceCustomer(invoice) === customer);
      const periodInvoices = relatedInvoices.filter(invoice => matchesDateRange(invoice.dueDate || invoice.date));
      const filteredInvoices = periodInvoices.filter(invoice => invoiceBalance(invoice) > 0);
      const invoiceDue = filteredInvoices.reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);

      const relatedAmcs = safeAmcContracts.filter(contract =>
        sameValue(contract.customerId, customer.id)
        || (contract.companyName && sameValue(contract.companyName, customer.companyName))
      );
      const filteredAmcs = relatedAmcs.filter(contract => matchesDateRange(contract.endDate));
      const amcDue = relatedAmcs.length
        ? filteredAmcs.reduce((sum, contract) => sum + Math.max(0, Number(contract.dueAmount) || 0), 0)
        : (!hasDateRange ? Math.max(0, Number(customer.amcDueAmount) || 0) : 0);
      const storedInvoiceDue = relatedInvoices.length || hasDateRange
        ? 0
        : Math.max(0, Number(customer.pendingOutstanding) || 0);
      const currentBalanceDue = invoiceDue + storedInvoiceDue + amcDue;
      if (currentBalanceDue <= 0) return null;
      const invoiceValue = periodInvoices.reduce((sum, invoice) => sum + (Number(invoice.totalAmount) || 0), 0);
      const storedDealValue = Number(customer.totalDealValue || customer.totalOrdersValue) || 0;
      const totalDealValue = hasDateRange ? invoiceValue : Math.max(invoiceValue, storedDealValue);
      const totalReceived = periodInvoices.length
        ? periodInvoices.reduce((sum, invoice) => sum + (Number(invoice.paidAmount) || 0), 0)
        : Math.max(0, totalDealValue - currentBalanceDue);
      return {
        customer,
        invoices: filteredInvoices,
        totalDealValue,
        totalReceived,
        currentBalanceDue
      };
    }).filter(Boolean);

    return rows.sort((a, b) => b.currentBalanceDue - a.currentBalanceDue);
  }, [safeCustomers, safeInvoices, safeAmcContracts, fromDate, toDate]);

  const expiringAMCs = useMemo(() => {
    return safeAmcContracts.filter(contract => ['expiring soon', 'expired'].includes(String(contract.status || '').toLowerCase())
      && matchesDateRange(contract.endDate)
      && matchesPendingSearch(contract.contractNo, contract.companyName, contract.productName, contract.status));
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
    return safeTasks.filter(task => {
      const deadline = String(task.deadline || task.dueDate || '').slice(0, 10);
      const status = String(task.status || '').toLowerCase();
      const isPastDue = /^\d{4}-\d{2}-\d{2}$/.test(deadline) && deadline < todayKey;
      return (status === 'delayed' || (status !== 'completed' && isPastDue))
        && matchesDateRange(deadline || task.date)
        && matchesPendingSearch(task.taskNo, task.taskId, task.title, task.companyName, task.assignedToName, task.status);
    });
  }, [safeTasks, fromDate, toDate, searchTerm, todayKey]);

  const handleOpenPayment = (inv) => {
    const customer = invoiceCustomer(inv);
    if (!customer) {
      showToast({ title: 'Client record not found', message: 'This invoice is not linked to a saved client. Link it to a client before recording payment.', type: 'error' });
      return;
    }
    setSelectedCustomerForReceipt(customer);
  };

  const handlePayNow = (receivable) => {
    setSelectedReceivable(receivable);
  };

  const handleCompleteTask = async task => {
    setUpdatingTaskId(task.id);
    const saved = await updateTaskStatus(task.id, 'Completed');
    setUpdatingTaskId('');
    if (saved) showToast({ title: 'Task completed', message: `${task.taskNo || task.taskId || task.title} was updated in the database.`, type: 'success' });
  };

  const handleConfirmPayment = ({ invoiceIds, invoiceNos, customerId, previousBalance, amount, mode, referenceNo }) => {
    if (!selectedReceivable) return;
    setIsSavingPayment(true);
    const result = collectInvoicePayment({ invoiceIds, customerId, previousBalance, amount, mode, referenceNo });
    setIsSavingPayment(false);
    if (!result?.receipt) {
      showToast({ title: 'Payment not saved', message: 'The payment could not be recorded. Check the client and open balance, then try again.', type: 'error' });
      return;
    }
    generatePaymentReceiptPDF({
      ...result.receipt,
      invoiceNo: result.invoice?.invoiceNo || invoiceNos?.join(', ') || `BAL-${selectedReceivable.customer.customerId}`,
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
          'Due Date': f.nextFollowUpDate || f.date || '',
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
          'Amount Due (INR)': invoiceBalance(inv)
        })),
        ...expiringAMCs.map(amc => ({
          'Category': 'AMC Renewal',
          'Identifier / Ref': amc.contractNo || '',
          'Contact / Rep': amc.companyName || '',
          'Remarks': amc.productName || '',
          'Due Date': amc.endDate || '',
          'Status': amc.status || 'Expiring Soon',
          'Amount Due (INR)': Math.max(0, Number(amc.dueAmount) || 0)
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
        ...pendingFollowups.map(f => ['Follow-Up', f.companyName || '-', f.remarks || 'Client inquiry', f.nextFollowUpDate || f.date || '-', f.status, '-']),
        ...overdueInvoices.map(i => ['Invoice Due', `${i.invoiceNo} (${i.companyName})`, 'Receivable balance', i.dueDate || '-', 'Pending', `Rs. ${invoiceBalance(i).toLocaleString('en-IN')}`]),
        ...expiringAMCs.map(a => ['AMC Renewal', `${a.contractNo} (${a.companyName})`, a.productName || 'Annual Maintenance', a.endDate || '-', a.status, `Rs. ${Math.max(0, Number(a.dueAmount) || 0).toLocaleString('en-IN')}`])
      ];

      const totalReceivable = overdueInvoices.reduce((sum, invoice) => sum + invoiceBalance(invoice), 0)
        + expiringAMCs.reduce((sum, contract) => sum + Math.max(0, Number(contract.dueAmount) || 0), 0);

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
  const overdueInvoiceTotal = overdueInvoices.reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
  const pendingKpis = [
    { label: 'Pending Follow-ups', value: pendingFollowups.length, note: 'Open sales follow-ups', valueColor: 'text-[#0a2552]' },
    { label: 'Overdue Invoices', value: overdueInvoices.length, note: `Outstanding: ₹${overdueInvoiceTotal.toLocaleString('en-IN')}`, valueColor: 'text-rose-700' },
    { label: 'AMC Renewals', value: expiringAMCs.length, note: 'Expired or expiring within 30 days', valueColor: 'text-[#0a2552]' },
    { label: 'Delayed Tasks', value: overdueTasks.length, note: 'Past due or marked delayed', valueColor: 'text-orange-700' }
  ];
  const pageHeading = currentView === 'pending-receivables'
    ? { title: 'Outstanding Receivables', description: 'Review open client balances and record incoming payments.' }
    : currentView === 'pending-tasks'
      ? { title: 'Overdue Tasks', description: 'Track delayed technical work and update task status.' }
      : { title: 'Pending Action Center', description: 'Manage client follow-ups, overdue collections, and AMC renewals in one place.' };

  if (currentUser?.id && appDataLoadErrorForUser === currentUser.id) {
    return <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center text-sm text-rose-700 shadow-sm">Pending records could not be loaded from MySQL. Check the backend connection and reload this page.</div>;
  }

  if (currentUser?.id && appDataLoadedForUser !== currentUser.id) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 shadow-sm">Loading pending records from the database...</div>;
  }

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1769c2]">CRM · Pending Work</p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[#0a2552]">{pageHeading.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{pageHeading.description}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 self-start rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2 sm:self-center">
          <span className="h-2 w-2 rounded-full bg-orange-500" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-600">Matching records</span>
          <span className="font-mono text-sm font-bold text-[#0a2552]">{totalPendingCount}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {pendingKpis.map(kpi => (
          <section key={kpi.label} className="flex min-h-28 flex-col justify-between rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm transition-shadow hover:shadow-md">
            <p className="text-xs font-semibold text-slate-600">{kpi.label}</p>
            <p className={`text-2xl font-bold tracking-tight ${kpi.valueColor}`}>{kpi.value.toLocaleString('en-IN')}</p>
            <p className="border-t border-slate-100 pt-2 text-[11px] text-slate-500">{kpi.note}</p>
          </section>
        ))}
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

      <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <label className="relative block w-full max-w-xl">
          <span className="sr-only">Search pending items</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Search client, invoice, follow-up, or task..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#1769c2] focus:bg-white focus:ring-2 focus:ring-blue-100" />
        </label>
        <span className="hidden whitespace-nowrap text-xs font-medium text-slate-500 sm:inline">Search current records</span>
      </div>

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
                        Due: {f.nextFollowUpDate || f.date || 'Date not set'} | Rep: {f.assignedToName || 'Unassigned'}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        updateFollowUpStatus(f.id, 'Completed');
                        showToast({ title: 'Follow-up completed', message: `Follow-up for ${f.companyName || f.clientName || 'client'} was updated.`, type: 'success' });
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
                overdueInvoices.map(inv => {
                  const linkedCustomer = invoiceCustomer(inv);
                  return (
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
                        <div className="font-bold text-rose-600">₹{invoiceBalance(inv).toLocaleString('en-IN')} Due</div>
                        <div className="text-[10px] text-slate-400">Total: ₹{(inv.totalAmount || 0).toLocaleString('en-IN')}</div>
                      </div>

                      <button
                        type="button"
                        disabled={!linkedCustomer}
                        onClick={() => handleOpenPayment(inv)}
                        title={linkedCustomer ? 'Record payment for this saved client' : 'Link this invoice to a saved client before collecting payment'}
                        className="inline-flex items-center space-x-1 rounded-lg bg-[#1769c2] px-3 py-1.5 font-bold text-white shadow-sm transition hover:bg-[#0a2552] disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>{linkedCustomer ? 'Collect' : 'Client not linked'}</span>
                      </button>
                    </div>
                  </div>
                  );
                })
              ) : (
                <div className="py-4 text-center text-slate-400 text-xs">No overdue invoices matching filter!</div>
              )}
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">AMC Renewals ({expiringAMCs.length})</h3>
              <button type="button" onClick={() => navigateTo('amc', 'amc-expiring')} className="text-xs font-semibold text-[#1769c2] hover:text-[#0a2552]">View AMC list</button>
            </div>
            {expiringAMCs.length ? (
              <div className="divide-y divide-slate-100">
                {expiringAMCs.map(contract => (
                  <div key={contract.id || contract.contractNo} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{contract.companyName || 'Client'} <span className="font-mono text-blue-700">{contract.contractNo}</span></p>
                      <p className="mt-1 text-slate-500">{contract.productName || 'AMC support'} · Expires {contract.endDate || 'date unavailable'}</p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${contract.status === 'Expired' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-orange-200 bg-orange-50 text-orange-700'}`}>
                      {contract.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : <p className="py-4 text-center text-xs text-slate-500">No AMC renewals are due in this date range.</p>}
          </section>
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
                  <tr className="border-b border-orange-200 bg-orange-50 font-semibold text-[#0a2552]">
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
                            type="button"
                            disabled={updatingTaskId === t.id}
                            onClick={() => handleCompleteTask(t)}
                            className="inline-flex items-center space-x-1 rounded-lg bg-[#1769c2] px-2.5 py-1 font-bold text-white transition hover:bg-[#0a2552] disabled:cursor-wait disabled:opacity-60"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>{updatingTaskId === t.id ? 'Saving...' : 'Mark Completed'}</span>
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
                <thead className="border-b border-orange-200 bg-orange-50 text-[#0a2552]"><tr><th className="p-3">Client ID / Name</th><th className="p-3 text-right">Total Deal Value</th><th className="p-3 text-right">Total Received</th><th className="p-3 text-right">Current Balance Due</th><th className="p-3 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleClientReceivables.map(row => <tr key={row.customer.id} className="hover:bg-slate-50/70">
                    <td className="p-3"><p className="font-mono text-[10px] font-bold text-blue-700">{row.customer.customerId}</p><p className="mt-1 font-bold text-slate-900">{row.customer.companyName}</p><p className="text-[10px] text-slate-500">{row.customer.name}</p></td>
                    <td className="p-3 text-right font-mono font-semibold text-slate-700">₹{row.totalDealValue.toLocaleString('en-IN')}</td>
                    <td className="p-3 text-right font-mono font-semibold text-emerald-700">₹{row.totalReceived.toLocaleString('en-IN')}</td>
                    <td className="p-3 text-right font-mono font-bold text-rose-700">₹{row.currentBalanceDue.toLocaleString('en-IN')}</td>
                    <td className="p-3 text-right"><button type="button" disabled={row.unlinked} onClick={() => handlePayNow(row)} title={row.unlinked ? 'Link this invoice to a saved client before collecting payment' : 'Record payment'} className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769c2] px-3 py-2 font-bold text-white hover:bg-[#0a2552] disabled:cursor-not-allowed disabled:bg-slate-300"><CreditCard className="h-3.5 w-3.5" />{row.unlinked ? 'Client not linked' : 'Pay Now'}</button></td>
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
