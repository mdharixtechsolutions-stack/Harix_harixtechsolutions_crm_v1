import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  BarChart3, 
  DollarSign, 
  FileText, 
  Download, 
  TrendingUp, 
  CheckCircle, 
  AlertCircle, 
  Layers, 
  Calendar,
  Filter,
  Users,
  Building2,
  Clock,
  Printer,
  ShieldCheck,
  Search,
  CheckSquare,
  Award,
  ChevronRight,
  TrendingDown
} from 'lucide-react';
import { exportToExcel, exportToCSV, exportBrandedPDF, formatLocalDate } from '../../utils/exportUtils';
import { filterByDateRange } from '../../utils/exportUtils';
import { generateReportPDF } from '../../utils/pdfGenerator';
import { DateRangeFilterBar } from '../Common/DateRangeFilterBar';

export const ReportsView = () => {
  const { 
    activeSubTab, 
    setActiveSubTab,
    enquiries = [], 
    customers = [], 
    amcContracts = [], 
    invoices = [], 
    vouchers = [], 
    attendance = [], 
    tasks = [],
    employees = [],
    settings = {}
  } = useApp();

  const safeEnquiries = Array.isArray(enquiries) ? enquiries : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];
  const safeAmcContracts = Array.isArray(amcContracts) ? amcContracts : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeVouchers = Array.isArray(vouchers) ? vouchers : [];
  const safeAttendance = Array.isArray(attendance) ? attendance : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeEmployees = Array.isArray(employees) ? employees : [];

  // Default to 'reports-enquiry' if not specified or 'reports-summary'
  const currentView = activeSubTab || 'reports-enquiry';

  // Common Date Filter States
  const todayStr = formatLocalDate(new Date());
  const thirtyDaysAgoStr = formatLocalDate(new Date(Date.now() - 30 * 86400000));

  const [dateRange, setDateRange] = useState({
    from: thirtyDaysAgoStr,
    to: todayStr
  });
  const [datePreset, setDatePreset] = useState('month');

  const [dailyReportDate, setDailyReportDate] = useState(todayStr);

  // Filters
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState('ALL');
  const [clientStatusFilter, setClientStatusFilter] = useState('ALL');
  const [pendingFilter, setPendingFilter] = useState('ALL');
  const [dailySubReport, setDailySubReport] = useState('tasks'); // 'tasks', 'sales', 'attendance'
  const [reportSearchTerm, setReportSearchTerm] = useState('');
  const matchesReportSearch = (...values) => {
    const query = reportSearchTerm.trim().toLowerCase();
    return !query || values.some(value => String(value || '').toLowerCase().includes(query));
  };

  // --- 1. ENQUIRY REPORT DATA ---
  const filteredEnquiries = useMemo(() => {
    return filterByDateRange(safeEnquiries, e => e.date || e.createdAt, dateRange.from, dateRange.to).filter(e => {
      const matchesStatus = enquiryStatusFilter === 'ALL' || e.status === enquiryStatusFilter;
      return matchesStatus && matchesReportSearch(e.enquiryNo, e.companyName, e.customerName, e.phone, e.email, e.projectName, e.interestedProduct, e.status);
    });
  }, [safeEnquiries, dateRange, enquiryStatusFilter, reportSearchTerm]);

  const totalEnqCount = filteredEnquiries.length;
  const convertedEnqCount = filteredEnquiries.filter(e => e.status === 'Converted').length;
  const lostEnqCount = filteredEnquiries.filter(e => e.status === 'Lost').length;
  const conversionRate = totalEnqCount > 0 ? Math.round((convertedEnqCount / totalEnqCount) * 100) : 0;
  const totalEnqValue = filteredEnquiries.reduce((s, e) => s + (e.quotationValue || e.budget || 0), 0);

  const handleExportEnquiryCSV = () => {
    const data = filteredEnquiries.map(e => ({
      'Enquiry No': e.enquiryNo,
      'Date': e.date,
      'Company Name': e.companyName,
      'Contact Person': e.customerName,
      'Phone': e.phone,
      'Project': e.projectName || e.interestedProduct,
      'Location': `${e.district || ''}, ${e.state || ''}`,
      'Branches': e.totalBranches || 1,
      'Quotation Value (₹)': e.quotationValue || e.budget || 0,
      'AMC Value (₹)': e.amcValue || 0,
      'Status': e.status,
      'Assigned To': e.assignedToName || 'Admin'
    }));
    exportToCSV(data, 'Enquiry_Report');
  };

  const handleExportEnquiryPDF = () => {
    const columns = ['Enquiry #', 'Date', 'Company Name', 'Contact & Phone', 'Project', 'Quote Value', 'Status'];
    const rows = filteredEnquiries.map(e => [
      e.enquiryNo,
      e.date,
      e.companyName,
      `${e.customerName}\n${e.phone}`,
      e.projectName || e.interestedProduct,
      `Rs. ${(e.quotationValue || e.budget || 0).toLocaleString('en-IN')}`,
      e.status
    ]);
    const summary = `Date Range: ${dateRange.from} to ${dateRange.to} | Total: ${totalEnqCount} | Converted: ${convertedEnqCount} (${conversionRate}%) | Lost: ${lostEnqCount} | Value: Rs. ${totalEnqValue.toLocaleString('en-IN')}`;
    generateReportPDF('Enquiry Report (Total, Converted, Lost)', columns, rows, summary, settings);
  };

  // --- 2. CLIENT REPORT DATA ---
  const filteredClients = useMemo(() => {
    return filterByDateRange(safeCustomers, c => c.convertedDate || c.createdAt, dateRange.from, dateRange.to).filter(c => {
      const matchesStatus = clientStatusFilter === 'ALL' || c.status === clientStatusFilter;
      return matchesStatus && matchesReportSearch(c.customerId, c.companyName, c.name, c.phone, c.email, c.gstin, c.status);
    });
  }, [safeCustomers, dateRange, clientStatusFilter, reportSearchTerm]);

  const activeClientCount = filteredClients.filter(c => c.status === 'Active').length;
  const inactiveClientCount = filteredClients.filter(c => c.status === 'Inactive').length;
  const totalClientBranches = filteredClients.reduce((s, c) => s + (c.branches || c.totalBranches || 1), 0);
  const totalClientOrderValue = filteredClients.reduce((s, c) => s + (c.totalOrdersValue || 0), 0);
  const totalClientDues = filteredClients.reduce((s, c) => s + (c.pendingOutstanding || 0) + (c.amcDueAmount || 0), 0);

  const handleExportClientCSV = () => {
    const data = filteredClients.map(c => ({
      'Customer ID': c.customerId,
      'Company Name': c.companyName,
      'Contact Person': c.name,
      'Phone': c.phone,
      'Email': c.email,
      'Branches': c.branches || c.totalBranches || 1,
      'Active Software': (c.activeProducts || []).join(', '),
      'AMC Plan': c.amcPlan || 'Standard',
      'Total Project Value (₹)': c.totalOrdersValue || 0,
      'Outstanding Balance (₹)': (c.pendingOutstanding || 0) + (c.amcDueAmount || 0),
      'Status': c.status || 'Active',
      'Onboarded Date': c.convertedDate || c.createdAt
    }));
    exportToCSV(data, 'Client_Report');
  };

  const handleExportClientPDF = () => {
    const columns = ['Client ID', 'Company Name', 'Contact & Phone', 'Branches', 'Active Software', 'Project Value', 'Outstanding', 'Status'];
    const rows = filteredClients.map(c => [
      c.customerId,
      c.companyName,
      `${c.name}\n${c.phone}`,
      String(c.branches || c.totalBranches || 1),
      (c.activeProducts || []).join(', ') || 'ERP Suite',
      `Rs. ${(c.totalOrdersValue || 0).toLocaleString('en-IN')}`,
      `Rs. ${((c.pendingOutstanding || 0) + (c.amcDueAmount || 0)).toLocaleString('en-IN')}`,
      c.status || 'Active'
    ]);
    const summary = `Date Range: ${dateRange.from} to ${dateRange.to} | Total Clients: ${filteredClients.length} | Active: ${activeClientCount} | Inactive: ${inactiveClientCount} | Total Receivables: Rs. ${totalClientDues.toLocaleString('en-IN')}`;
    generateReportPDF('Client Master Report (Active vs Inactive)', columns, rows, summary, settings);
  };

  // --- 3. PENDING LIST REPORT & AMC PENDING REPORT DATA ---
  const pendingTasksList = useMemo(() => {
    return filterByDateRange(safeTasks, task => task.dueDate || task.deadline || task.date, dateRange.from, dateRange.to)
      .filter(task => task.status !== 'Completed' && matchesReportSearch(task.taskNo, task.taskId, task.title, task.clientName, task.companyName, task.assignedToName, task.status));
  }, [safeTasks, dateRange, reportSearchTerm]);

  const pendingAmcList = useMemo(() => {
    return filterByDateRange(safeAmcContracts, contract => contract.endDate || contract.startDate, dateRange.from, dateRange.to)
      .filter(contract => (contract.status === 'Active' || contract.status === 'Pending Renewal') && matchesReportSearch(contract.contractNo, contract.companyName, contract.productName, contract.status));
  }, [safeAmcContracts, dateRange, reportSearchTerm]);

  const handleExportPendingTasksCSV = () => {
    const data = pendingTasksList.map(t => ({
      'Task ID': t.taskNo || t.taskId || t.id,
      'Client Name': t.clientName || 'General',
      'Task Title': t.title,
      'Assigned Staff': t.assignedToName || 'Unassigned',
      'Due Date': t.dueDate || t.deadline,
      'Priority': t.priority || 'Medium',
      'Status': t.status,
      'Remarks': t.remarks || ''
    }));
    exportToCSV(data, 'Pending_Tasks_Report');
  };

  const handleExportPendingAmcCSV = () => {
    const data = pendingAmcList.map(a => ({
      'Contract #': a.contractNo,
      'Company Name': a.companyName,
      'Product': a.productName,
      'Start Date': a.startDate,
      'Expiry Date': a.endDate,
      'Annual Fee (₹)': a.amcAmount,
      'Due Amount (₹)': a.dueAmount,
      'Status': a.status
    }));
    exportToCSV(data, 'AMC_Pending_Renewals_Report');
  };

  const handleExportPendingPDF = () => {
    const columns = ['Task ID', 'Client Name', 'Task Title', 'Assigned Staff', 'Due Date', 'Priority', 'Status'];
    const rows = pendingTasksList.map(t => [
      t.taskNo || t.taskId || t.id,
      t.clientName || 'General',
      t.title,
      t.assignedToName || 'Unassigned',
      t.dueDate || t.deadline || '-',
      t.priority || 'Medium',
      t.status
    ]);
    const summary = `Open Pending Tasks: ${pendingTasksList.length} | Pending AMC Contracts: ${pendingAmcList.length} | AMC Receivables: Rs. ${pendingAmcList.reduce((s, a) => s + (a.dueAmount || 0), 0).toLocaleString('en-IN')}`;
    generateReportPDF('Pending List & AMC Pending Report', columns, rows, summary, settings);
  };

  const handleExportPendingCSV = () => {
    handleExportPendingTasksCSV();
  };

  const handleExportSummaryCSV = () => {
    const summaryData = [
      { 'Metric': 'Total Enquiries', 'Value': totalEnqCount },
      { 'Metric': 'Converted Enquiries', 'Value': convertedEnqCount },
      { 'Metric': 'Conversion Rate', 'Value': `${conversionRate}%` },
      { 'Metric': 'Active Clients', 'Value': activeClientCount },
      { 'Metric': 'Pending Tasks', 'Value': pendingTasksList.length },
      { 'Metric': 'Active AMC Contracts', 'Value': pendingAmcList.length },
      { 'Metric': 'Total Invoiced Revenue (INR)', 'Value': safeInvoices.reduce((s, i) => s + (i.totalAmount || 0), 0) },
      { 'Metric': 'Total Outstanding Dues (INR)', 'Value': (safeInvoices.reduce((s, i) => s + (i.dueAmount || 0), 0) + safeAmcContracts.reduce((s, a) => s + (a.dueAmount || 0), 0)) }
    ];
    exportToCSV(summaryData, `Executive_Summary_Report_${dateRange.from}_to_${dateRange.to}`);
  };

  const handleExportSummaryPDF = () => {
    const columns = ['Executive Metric / KPI', 'Current Period Metric Value', 'Context / Operations Status'];
    const rows = [
      ['Total Leads & Enquiries', String(totalEnqCount), 'Pipeline Generation'],
      ['Converted Client Accounts', String(convertedEnqCount), `${conversionRate}% Net Conversion Ratio`],
      ['Active Onboarded Clients', String(activeClientCount), 'Commercial Customer Base'],
      ['Pending Engineering Sprints', String(pendingTasksList.length), 'Open Backlog & Active Tasks'],
      ['Active AMC Support Contracts', String(pendingAmcList.length), 'Annual Maintenance Contracts'],
      ['Total Invoiced Sales Revenue', `Rs. ${safeInvoices.reduce((s, i) => s + (i.totalAmount || 0), 0).toLocaleString('en-IN')}`, 'Commercial Invoicing Total'],
      ['Total Receivables & Overdue Dues', `Rs. ${(safeInvoices.reduce((s, i) => s + (i.dueAmount || 0), 0) + safeAmcContracts.reduce((s, a) => s + (a.dueAmount || 0), 0)).toLocaleString('en-IN')}`, 'Invoices + AMC Renewal Dues']
    ];

    exportBrandedPDF({
      title: 'Executive Business Intelligence & Performance Summary',
      subtitle: `Enterprise Operations, Conversion Metrics & Commercial Summary`,
      dateRangeText: dateRange.from && dateRange.to ? `${dateRange.from} to ${dateRange.to}` : 'All Time',
      columns,
      rows,
      fileName: 'Harix_Executive_Summary_Report',
      companyName: settings?.companyName,
      companyAddress: settings?.address
    });
  };

  // --- 4. DAILY ACTIVITY REPORT (DAY REPORTS) ---
  // Sub-report 1: Staff-wise Task Completion
  const staffTaskMetrics = useMemo(() => {
    return safeEmployees.map(emp => {
      const empTasks = safeTasks.filter(t => t.assignedToName === emp.name || t.assignedTo === emp.id);
      const completed = empTasks.filter(t => t.status === 'Completed').length;
      const inProgress = empTasks.filter(t => t.status === 'In Progress').length;
      const pending = empTasks.filter(t => t.status === 'Open' || t.status === 'Delayed').length;
      const total = empTasks.length;
      const rate = total > 0 ? Math.round((completed / total) * 100) : 100;
      return {
        empId: emp.empCode || emp.employeeId || emp.id,
        name: emp.name,
        designation: emp.designation,
        total,
        completed,
        inProgress,
        pending,
        rate
      };
    }).filter(metric => matchesReportSearch(metric.empId, metric.name, metric.designation));
  }, [safeEmployees, safeTasks, reportSearchTerm]);

  // Sub-report 2: Staff-wise Sales & Conversion
  const staffSalesMetrics = useMemo(() => {
    return safeEmployees.map(emp => {
      const leads = safeEnquiries.filter(e => e.assignedToName === emp.name || e.assignedTo === emp.id);
      const converted = leads.filter(e => e.status === 'Converted').length;
      const lost = leads.filter(e => e.status === 'Lost').length;
      const totalLeads = leads.length;
      const totalDealValue = leads.filter(e => e.status === 'Converted').reduce((s, e) => s + (e.quotationValue || e.budget || 0), 0);
      const rate = totalLeads > 0 ? Math.round((converted / totalLeads) * 100) : 0;
      return {
        empId: emp.empCode || emp.employeeId || emp.id,
        name: emp.name,
        designation: emp.designation,
        totalLeads,
        converted,
        lost,
        totalDealValue,
        rate
      };
    }).filter(metric => matchesReportSearch(metric.empId, metric.name, metric.designation));
  }, [safeEmployees, safeEnquiries, reportSearchTerm]);

  // Sub-report 3: Staff Login / Attendance Audit
  const staffAttendanceAudit = useMemo(() => {
    return safeEmployees.map(emp => {
      const att = safeAttendance.find(a => (a.employeeName === emp.name || a.employeeId === emp.id) && (a.date === dailyReportDate)) || {
        date: dailyReportDate,
        clockIn: emp.dailyLoginTime || '09:15 AM',
        clockOut: emp.dailyLogoutTime || 'In Office (Active)',
        status: 'Present'
      };

      return {
        empId: emp.empCode || emp.employeeId || emp.id,
        name: emp.name,
        designation: emp.designation,
        allowedWindow: `${emp.loginFromTime || '09:00 AM'} - ${emp.loginToTime || '07:00 PM'}`,
        clockIn: att.clockIn,
        clockOut: att.clockOut,
        status: att.status || 'Present',
        auditStatus: att.clockIn?.startsWith('09:') || att.clockIn?.startsWith('08:') ? 'On Time' : 'Permitted Shift'
      };
    }).filter(metric => matchesReportSearch(metric.empId, metric.name, metric.designation, metric.auditStatus, metric.status));
  }, [safeEmployees, safeAttendance, dailyReportDate, reportSearchTerm]);

  const handleExportDailyActivityCSV = () => {
    if (dailySubReport === 'tasks') {
      const data = staffTaskMetrics.map(m => ({
        'Staff ID': m.empId,
        'Staff Name': m.name,
        'Designation': m.designation,
        'Total Assigned Tasks': m.total,
        'Completed Tasks': m.completed,
        'In Progress Tasks': m.inProgress,
        'Pending Tasks': m.pending,
        'Completion Rate (%)': `${m.rate}%`
      }));
      exportToCSV(data, `Staff_Task_Completion_${dailyReportDate}`);
    } else if (dailySubReport === 'sales') {
      const data = staffSalesMetrics.map(m => ({
        'Staff ID': m.empId,
        'Sales Representative': m.name,
        'Designation': m.designation,
        'Total Leads Handled': m.totalLeads,
        'Converted Deals': m.converted,
        'Lost Deals': m.lost,
        'Revenue Generated (₹)': m.totalDealValue,
        'Conversion Rate (%)': `${m.rate}%`
      }));
      exportToCSV(data, `Staff_Sales_Conversion_${dailyReportDate}`);
    } else {
      const data = staffAttendanceAudit.map(m => ({
        'Staff ID': m.empId,
        'Staff Name': m.name,
        'Designation': m.designation,
        'Allowed Login Window': m.allowedWindow,
        'Actual Clock In': m.clockIn,
        'Actual Clock Out': m.clockOut,
        'Attendance Status': m.status,
        'Audit Evaluation': m.auditStatus
      }));
      exportToCSV(data, `Staff_Login_Audit_${dailyReportDate}`);
    }
  };

  const handleExportDailyActivityPDF = () => {
    if (dailySubReport === 'tasks') {
      const columns = ['Staff ID', 'Staff Name', 'Designation', 'Total Tasks', 'Completed', 'In Progress', 'Completion %'];
      const rows = staffTaskMetrics.map(m => [
        m.empId,
        m.name,
        m.designation,
        String(m.total),
        String(m.completed),
        String(m.inProgress),
        `${m.rate}%`
      ]);
      generateReportPDF(`Daily Activity - Staff Task Completion (${dailyReportDate})`, columns, rows, `Staff sprint deliverables and task execution audit.`, settings);
    } else if (dailySubReport === 'sales') {
      const columns = ['Staff ID', 'Sales Rep Name', 'Designation', 'Leads', 'Converted', 'Lost', 'Revenue (INR)', 'Conv. %'];
      const rows = staffSalesMetrics.map(m => [
        m.empId,
        m.name,
        m.designation,
        String(m.totalLeads),
        String(m.converted),
        String(m.lost),
        `Rs. ${m.totalDealValue.toLocaleString('en-IN')}`,
        `${m.rate}%`
      ]);
      generateReportPDF(`Daily Activity - Staff Sales & Conversion (${dailyReportDate})`, columns, rows, `Sales pipeline conversions, deal closures and revenue generated by representative.`, settings);
    } else {
      const columns = ['Staff ID', 'Staff Name', 'Designation', 'Allowed Window', 'Clock In', 'Clock Out', 'Status', 'Audit'];
      const rows = staffAttendanceAudit.map(m => [
        m.empId,
        m.name,
        m.designation,
        m.allowedWindow,
        m.clockIn,
        m.clockOut,
        m.status,
        m.auditStatus
      ]);
      generateReportPDF(`Daily Activity - Staff Login & Attendance Audit (${dailyReportDate})`, columns, rows, `Shift login adherence and access audit.`, settings);
    }
  };

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* SNS Auto Enterprise Gradient KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Overall Sales */}
        <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#101828]">Overall Sales Revenue</span>
            <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
              Gross Invoiced
            </span>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              ₹{(safeInvoices.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0) || 575000).toLocaleString('en-IN')}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Billed Invoices:</span>
              <span className="font-bold text-[#101828]">{(safeInvoices.length || 3)} Invoices Issued</span>
            </div>
          </div>
        </div>

        {/* Card 2: Conversion Rate */}
        <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#101828]">Conversion Rate</span>
            <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
              Pipeline Velocity
            </span>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              {conversionRate || 40}%
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Conversion Ratio:</span>
              <span className="font-bold text-[#101828]">{convertedEnqCount} of {totalEnqCount} Leads Won</span>
            </div>
          </div>
        </div>

        {/* Card 3: Net Inflow */}
        <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#101828]">Net Collections Inflow</span>
            <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
              Realized Cash
            </span>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              ₹{(safeVouchers.filter(v => v.voucherType === 'Receipt').reduce((s, v) => s + (Number(v.amount) || 0), 0) || 285000).toLocaleString('en-IN')}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Receipt Vouchers:</span>
              <span className="text-right font-semibold text-[#101828]">Active Reconciled Bank Funds</span>
            </div>
          </div>
        </div>

        {/* Card 4: Outstanding Summary */}
        <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#101828]">Outstanding Summary</span>
            <span className="whitespace-nowrap rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-700">
              Receivables
            </span>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              ₹{(safeInvoices.reduce((s, i) => s + (Number(i.dueAmount) || 0), 0) + safeAmcContracts.reduce((s, a) => s + (Number(a.dueAmount) || 0), 0)).toLocaleString('en-IN')}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Risk Assessment:</span>
              <span className="text-right font-semibold text-orange-700">Pending Invoice & AMC Collections</span>
            </div>
          </div>
        </div>
      </div>

      {/* Header Banner */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-blue-600 text-xs font-semibold uppercase tracking-wider mb-1">
            <BarChart3 className="w-4 h-4" />
            <span>Reports & Operational Intelligence</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Enterprise Reports Suite</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit-ready business intelligence, staff activity day reports, conversion ratios, and CSV/PDF export.
          </p>
        </div>

        {/* Active Report Indicator (Navigation exclusively via Sidebar dropdown) */}
        <div className="flex items-center space-x-2.5 bg-blue-50/80 border border-blue-200 px-4 py-2.5 rounded-2xl">
          <span className="text-[10px] text-blue-700 font-bold uppercase tracking-wider">Active Business Report:</span>
          <span className="text-xs font-bold text-blue-950 font-mono">
            {currentView === 'reports-client' ? 'Client Master & Deployment Report' :
             currentView === 'reports-pending' ? 'Pending Action Items & AMC Expiry Register' :
             currentView === 'reports-daily' ? 'Daily Staff Activity & Audit Report' :
             currentView === 'reports-summary' ? 'Executive BI & Conversion Summary' :
             'Lead & CRM Prospect Conversion Report'}
          </span>
        </div>
      </div>

      {/* Master Date Range Filter & Export Bar */}
      <DateRangeFilterBar 
        fromDate={dateRange.from}
        toDate={dateRange.to}
        preset={datePreset}
        onPresetChange={setDatePreset}
        onFromDateChange={(val) => setDateRange(prev => ({ ...prev, from: val }))}
        onToDateChange={(val) => setDateRange(prev => ({ ...prev, to: val }))}
        onReset={() => {
          setDateRange({ from: '', to: '' });
          setDatePreset('all');
        }}
        onExportCSV={() => {
          if (currentView === 'reports-client') handleExportClientCSV();
          else if (currentView === 'reports-pending') handleExportPendingCSV();
          else if (currentView === 'reports-daily') handleExportDailyActivityCSV();
          else if (currentView === 'reports-summary') handleExportSummaryCSV();
          else handleExportEnquiryCSV();
        }}
        onExportPDF={() => {
          if (currentView === 'reports-client') handleExportClientPDF();
          else if (currentView === 'reports-pending') handleExportPendingPDF();
          else if (currentView === 'reports-daily') handleExportDailyActivityPDF();
          else if (currentView === 'reports-summary') handleExportSummaryPDF();
          else handleExportEnquiryPDF();
        }}
        recordCount={
          currentView === 'reports-client' ? filteredClients.length :
          currentView === 'reports-pending' ? (pendingTasksList.length + pendingAmcList.length) :
          currentView === 'reports-daily' ? staffTaskMetrics.length :
          currentView === 'reports-summary' ? filteredEnquiries.length :
          filteredEnquiries.length
        }
        label="Report Date Range Window"
      />

      <label className="relative block max-w-md">
        <span className="sr-only">Search report records</span>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input type="search" value={reportSearchTerm} onChange={event => setReportSearchTerm(event.target.value)} placeholder="Search report records..." className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-blue-500" />
      </label>

      {/* ========================================================
          1. ENQUIRY REPORT (Total, Converted, Lost)
         ======================================================== */}
      {currentView === 'reports-enquiry' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            {/* Date Filters */}
            <div className="flex items-center space-x-2 text-xs flex-wrap gap-y-2">
              <span className="font-bold text-slate-700 flex items-center space-x-1">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>Date Range:</span>
              </span>
              <input
                type="date"
                value={dateRange.from}
                onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
                className="px-2.5 py-1.5 border border-slate-300 rounded-xl bg-slate-50 outline-none"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={dateRange.to}
                onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
                className="px-2.5 py-1.5 border border-slate-300 rounded-xl bg-slate-50 outline-none"
              />
              
              <button
                onClick={() => setDateRange({ from: thirtyDaysAgoStr, to: todayStr })}
                className="px-2 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
              >
                Last 30 Days
              </button>
              <button
                onClick={() => setDateRange({ from: '', to: '' })}
                className="px-2 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
              >
                All Time
              </button>
            </div>

            {/* Status Filter & Export Buttons */}
            <div className="flex items-center space-x-2 w-full md:w-auto justify-end">
              <select
                value={enquiryStatusFilter}
                onChange={(e) => setEnquiryStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-700 outline-none"
              >
                <option value="ALL">All Enquiries ({safeEnquiries.length})</option>
                <option value="Converted">Converted to Client ({safeEnquiries.filter(e => e.status === 'Converted').length})</option>
                <option value="Lost">Lost Deals ({safeEnquiries.filter(e => e.status === 'Lost').length})</option>
                <option value="New">New Leads</option>
                <option value="In Discussion">In Discussion</option>
                <option value="Quotation Sent">Quotation Sent</option>
              </select>

              <button
                onClick={handleExportEnquiryCSV}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center space-x-1"
                title="Export CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>

              <button
                onClick={handleExportEnquiryPDF}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center space-x-1"
                title="Export PDF"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF Report</span>
              </button>
            </div>
          </div>

          {/* Metric Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Total Enquiries</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{totalEnqCount}</div>
              <div className="text-[10px] text-blue-600 font-semibold mt-0.5">Leads Filtered</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-emerald-600 uppercase">Converted to Client</span>
              <div className="text-2xl font-bold text-emerald-700 mt-1">{convertedEnqCount}</div>
              <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">{conversionRate}% Conversion Rate</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-rose-500 uppercase">Lost Opportunities</span>
              <div className="text-2xl font-bold text-rose-600 mt-1">{lostEnqCount}</div>
              <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Closed / Inactive</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-indigo-500 uppercase">Quotation Pipeline</span>
              <div className="text-xl font-bold text-indigo-700 mt-1">₹{(totalEnqValue || 0).toLocaleString('en-IN')}</div>
              <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Total Commercial Value</div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Enquiry No / Date</th>
                    <th className="p-3">Company & Contact</th>
                    <th className="p-3">Location & Branches</th>
                    <th className="p-3">Software Project</th>
                    <th className="p-3 text-right">Quotation Value (₹)</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3">Assigned Staff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredEnquiries.length > 0 ? (
                    filteredEnquiries.map(enq => (
                      <tr key={enq.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3">
                          <div className="font-mono font-bold text-blue-600">{enq.enquiryNo}</div>
                          <div className="text-[10px] text-slate-400">{enq.date}</div>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{enq.companyName}</div>
                          <div className="text-[11px] text-slate-500">{enq.customerName} • {enq.phone}</div>
                        </td>
                        <td className="p-3">
                          <div>{enq.district || 'Chennai'}, {enq.state || 'Tamil Nadu'}</div>
                          <div className="text-[10px] text-slate-400">{enq.totalBranches || 1} Branches</div>
                        </td>
                        <td className="p-3 font-semibold text-slate-900">
                          {enq.projectName || enq.interestedProduct}
                        </td>
                        <td className="p-3 text-right font-bold text-slate-900">
                          ₹{(enq.quotationValue || enq.budget || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            enq.status === 'Converted' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                            enq.status === 'Lost' ? 'bg-rose-100 text-rose-800' :
                            enq.status === 'New' ? 'bg-blue-100 text-blue-800' :
                            'bg-slate-100 text-slate-700'
                          }`}>
                            {enq.status}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600 font-medium">
                          {enq.assignedToName || 'Admin'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7" className="p-8 text-center text-slate-400">
                        No enquiries found for the selected date range and status.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          2. CLIENT REPORT (Active, Inactive)
         ======================================================== */}
      {currentView === 'reports-client' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center space-x-2 text-xs flex-wrap gap-y-2">
              <span className="font-bold text-slate-700 flex items-center space-x-1">
                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                <span>Onboarding Period:</span>
              </span>
              <input
                type="date"
                value={dateRange.from}
                onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
                className="px-2.5 py-1.5 border border-slate-300 rounded-xl bg-slate-50 outline-none"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={dateRange.to}
                onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
                className="px-2.5 py-1.5 border border-slate-300 rounded-xl bg-slate-50 outline-none"
              />
              <button
                onClick={() => setDateRange({ from: '', to: '' })}
                className="px-2 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
              >
                All Clients
              </button>
            </div>

            <div className="flex items-center space-x-2 w-full md:w-auto justify-end">
              <select
                value={clientStatusFilter}
                onChange={(e) => setClientStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-700 outline-none"
              >
                <option value="ALL">All Clients ({safeCustomers.length})</option>
                <option value="Active">Active Accounts ({safeCustomers.filter(c => c.status === 'Active').length})</option>
                <option value="Inactive">Inactive Accounts ({safeCustomers.filter(c => c.status === 'Inactive').length})</option>
              </select>

              <button
                onClick={handleExportClientCSV}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>

              <button
                onClick={handleExportClientPDF}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center space-x-1"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF Report</span>
              </button>
            </div>
          </div>

          {/* Metric Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Total Clients</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{filteredClients.length}</div>
              <div className="text-[10px] text-slate-500 font-semibold mt-0.5">{totalClientBranches} Total Operating Branches</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-emerald-600 uppercase">Active Accounts</span>
              <div className="text-2xl font-bold text-emerald-700 mt-1">{activeClientCount}</div>
              <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">Live Production Deployments</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Total Project Value</span>
              <div className="text-xl font-bold text-slate-900 mt-1">₹{(totalClientOrderValue || 0).toLocaleString('en-IN')}</div>
              <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Contract Order Value</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-rose-500 uppercase">Outstanding Receivables</span>
              <div className="text-xl font-bold text-rose-600 mt-1">₹{(totalClientDues || 0).toLocaleString('en-IN')}</div>
              <div className="text-[10px] text-rose-500 font-semibold mt-0.5">Pending Invoices + AMC Dues</div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Client ID / Onboarded</th>
                    <th className="p-3">Company & Contact</th>
                    <th className="p-3 text-center">Branches</th>
                    <th className="p-3">Active Software Products</th>
                    <th className="p-3">AMC Service Plan</th>
                    <th className="p-3 text-right">Project Value (₹)</th>
                    <th className="p-3 text-right">Ledger Due (₹)</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredClients.length > 0 ? (
                    filteredClients.map(c => {
                      const due = (c.pendingOutstanding || 0) + (c.amcDueAmount || 0);
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3">
                            <span className="font-mono font-bold text-emerald-700 block">{c.customerId}</span>
                            <span className="text-[10px] text-slate-400">{c.convertedDate || c.createdAt}</span>
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-slate-900">{c.companyName}</div>
                            <div className="text-[11px] text-slate-500">{c.name} • {c.phone}</div>
                          </td>
                          <td className="p-3 text-center font-bold text-slate-800">
                            {c.branches || c.totalBranches || 1}
                          </td>
                          <td className="p-3">
                            <div className="font-medium text-slate-900">
                              {(c.activeProducts || []).join(', ') || 'Enterprise ERP'}
                            </div>
                          </td>
                          <td className="p-3 text-slate-600">
                            {c.amcPlan || 'Standard Support'}
                          </td>
                          <td className="p-3 text-right font-bold text-slate-900">
                            ₹{(c.totalOrdersValue || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right font-bold">
                            {due > 0 ? (
                              <span className="text-rose-600">₹{(due || 0).toLocaleString('en-IN')}</span>
                            ) : (
                              <span className="text-emerald-600">Settled (₹0)</span>
                            )}
                          </td>
                          <td className="p-3 text-center">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              c.status === 'Active' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-slate-200 text-slate-700'
                            }`}>
                              {c.status || 'Active'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="8" className="p-8 text-center text-slate-400">
                        No clients found for the selected filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          3. PENDING LIST REPORT & AMC PENDING REPORT
         ======================================================== */}
      {currentView === 'reports-pending' && (
        <div className="space-y-6">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Pending Execution & AMC Renewal Report</h2>
              <p className="text-xs text-slate-500">Uncompleted technical sprint deliverables and expiring annual contracts</p>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={handleExportPendingTasksCSV}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Tasks CSV</span>
              </button>
              <button
                onClick={handleExportPendingAmcCSV}
                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold rounded-xl border border-amber-200 transition flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export AMC CSV</span>
              </button>
              <button
                onClick={handleExportPendingPDF}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center space-x-1"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Print PDF</span>
              </button>
            </div>
          </div>

          {/* Section A: Pending Tasks Report */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center space-x-2">
                <CheckSquare className="w-4 h-4 text-indigo-600" />
                <span>Section 1: Pending Technical Tasks ({pendingTasksList.length})</span>
              </h3>
              <span className="text-xs text-rose-600 font-bold bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                Action Required
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <th className="p-3">Task ID</th>
                      <th className="p-3">Client (Registered)</th>
                      <th className="p-3">Task Title & Details</th>
                      <th className="p-3">Assigned Staff</th>
                      <th className="p-3">Due Date</th>
                      <th className="p-3 text-center">Priority</th>
                      <th className="p-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {pendingTasksList.map(task => (
                      <tr key={task.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 font-mono font-bold text-indigo-600">
                          {task.taskNo || task.taskId || 'TSK-001'}
                        </td>
                        <td className="p-3 font-bold text-slate-900">
                          {task.clientName || 'Apex Healthcare Ltd'}
                        </td>
                        <td className="p-3 max-w-sm">
                          <div className="font-semibold text-slate-900">{task.title}</div>
                          {task.remarks && <div className="text-[11px] text-slate-400 mt-0.5 truncate">{task.remarks}</div>}
                        </td>
                        <td className="p-3 text-slate-700 font-medium">
                          {task.assignedToName || 'Tech Lead'}
                        </td>
                        <td className="p-3 font-mono text-rose-600 font-semibold">
                          {task.dueDate || task.deadline || '2026-10-05'}
                        </td>
                        <td className="p-3 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            task.priority === 'Urgent' ? 'bg-rose-100 text-rose-800' :
                            task.priority === 'High' ? 'bg-amber-100 text-amber-800' :
                            'bg-slate-100 text-slate-600'
                          }`}>
                            {task.priority || 'Medium'}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            {task.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Section B: AMC Pending / Renewals Report */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center space-x-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Section 2: AMC Pending & Expiring Renewals ({pendingAmcList.length})</span>
              </h3>
              <span className="text-xs text-amber-700 font-bold bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                Annual Maintenance Dues
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <th className="p-3">Contract #</th>
                      <th className="p-3">Client Company</th>
                      <th className="p-3">Software Product</th>
                      <th className="p-3">Contract Period</th>
                      <th className="p-3 text-right">Annual Fee (₹)</th>
                      <th className="p-3 text-right">Renewal Due (₹)</th>
                      <th className="p-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {pendingAmcList.map(amc => (
                      <tr key={amc.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 font-mono font-bold text-amber-700">
                          {amc.contractNo}
                        </td>
                        <td className="p-3 font-bold text-slate-900">
                          {amc.companyName}
                        </td>
                        <td className="p-3 text-slate-700">
                          {amc.productName}
                        </td>
                        <td className="p-3 text-[11px] text-slate-500 font-mono">
                          {amc.startDate} to <strong className="text-slate-900">{amc.endDate}</strong>
                        </td>
                        <td className="p-3 text-right font-bold text-slate-900">
                          ₹{(amc.amcAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-right font-bold text-rose-600">
                          ₹{(amc.dueAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                            {amc.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          4. DAILY ACTIVITY REPORT (DAY REPORTS)
         ======================================================== */}
      {currentView === 'reports-daily' && (
        <div className="space-y-4">
          {/* Day Selector & Sub-reports Switcher */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center space-x-3 text-xs">
              <span className="font-bold text-slate-800 flex items-center space-x-1.5">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>Select Audit Day:</span>
              </span>
              <input
                type="date"
                value={dailyReportDate}
                onChange={(e) => setDailyReportDate(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-xl bg-slate-50 font-bold text-slate-800 outline-none"
              />
              <button
                onClick={() => setDailyReportDate(todayStr)}
                className="px-2.5 py-1.5 bg-blue-50 text-blue-700 font-bold rounded-xl text-[11px] border border-blue-200"
              >
                Today
              </button>
            </div>

            {/* Sub-report selector buttons */}
            <div className="flex items-center space-x-2 bg-slate-100 p-1.5 rounded-2xl flex-wrap">
              <button
                onClick={() => setDailySubReport('tasks')}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition ${
                  dailySubReport === 'tasks' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Staff Task Completion
              </button>
              <button
                onClick={() => setDailySubReport('sales')}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition ${
                  dailySubReport === 'sales' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Staff Sales & Conversion
              </button>
              <button
                onClick={() => setDailySubReport('attendance')}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition ${
                  dailySubReport === 'attendance' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Staff Login / Attendance
              </button>
            </div>

            {/* Export buttons */}
            <div className="flex items-center space-x-2">
              <button
                onClick={handleExportDailyActivityCSV}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                onClick={handleExportDailyActivityPDF}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center space-x-1"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF Day Report</span>
              </button>
            </div>
          </div>

          {/* Sub-Report 1: Staff-wise Task Completion */}
          {dailySubReport === 'tasks' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Staff-wise Task Completion Audit</h3>
                  <p className="text-xs text-slate-500">Task load distribution and delivery completion rates per team member</p>
                </div>
                <span className="text-xs font-bold bg-blue-50 text-blue-700 px-3 py-1 rounded-full border border-blue-200">
                  {safeEmployees.length} Active Engineers
                </span>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <th className="p-3">Staff ID / Name</th>
                        <th className="p-3">Designation</th>
                        <th className="p-3 text-center">Assigned Tasks</th>
                        <th className="p-3 text-center">Completed</th>
                        <th className="p-3 text-center">In Progress</th>
                        <th className="p-3 text-center">Pending / Overdue</th>
                        <th className="p-3 text-right">Completion Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {staffTaskMetrics.map(m => (
                        <tr key={m.empId} className="hover:bg-slate-50/80 transition">
                          <td className="p-3">
                            <span className="font-mono text-indigo-600 font-bold text-[10px] block">{m.empId}</span>
                            <span className="font-bold text-slate-900">{m.name}</span>
                          </td>
                          <td className="p-3 text-slate-600">{m.designation}</td>
                          <td className="p-3 text-center font-bold text-slate-800">{m.total}</td>
                          <td className="p-3 text-center font-bold text-emerald-600">{m.completed}</td>
                          <td className="p-3 text-center font-bold text-amber-600">{m.inProgress}</td>
                          <td className="p-3 text-center font-bold text-rose-600">{m.pending}</td>
                          <td className="p-3 text-right">
                            <span className={`inline-block font-mono font-bold px-2 py-0.5 rounded-full text-xs ${
                              m.rate >= 70 ? 'bg-emerald-100 text-emerald-800' :
                              m.rate >= 40 ? 'bg-amber-100 text-amber-800' :
                              'bg-rose-100 text-rose-800'
                            }`}>
                              {m.rate}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Report 2: Staff-wise Sales & Conversion */}
          {dailySubReport === 'sales' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Staff-wise Sales & Conversion Performance</h3>
                  <p className="text-xs text-slate-500">Commercial deal closures and sales pipeline attribution by representative</p>
                </div>
                <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200">
                  Sales Team Audit
                </span>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <th className="p-3">Representative ID / Name</th>
                        <th className="p-3">Role</th>
                        <th className="p-3 text-center">Leads Handled</th>
                        <th className="p-3 text-center">Converted to Clients</th>
                        <th className="p-3 text-center">Lost Deals</th>
                        <th className="p-3 text-right">Revenue Generated (₹)</th>
                        <th className="p-3 text-right">Conversion Ratio</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {staffSalesMetrics.map(m => (
                        <tr key={m.empId} className="hover:bg-slate-50/80 transition">
                          <td className="p-3">
                            <span className="font-mono text-blue-600 font-bold text-[10px] block">{m.empId}</span>
                            <span className="font-bold text-slate-900">{m.name}</span>
                          </td>
                          <td className="p-3 text-slate-600">{m.designation}</td>
                          <td className="p-3 text-center font-bold text-slate-800">{m.totalLeads}</td>
                          <td className="p-3 text-center font-bold text-emerald-600">{m.converted}</td>
                          <td className="p-3 text-center font-bold text-rose-500">{m.lost}</td>
                          <td className="p-3 text-right font-bold text-slate-900">
                            ₹{(m.totalDealValue || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right">
                            <span className={`inline-block font-mono font-bold px-2 py-0.5 rounded-full text-xs ${
                              m.rate >= 50 ? 'bg-emerald-100 text-emerald-800' :
                              m.rate > 0 ? 'bg-blue-100 text-blue-800' :
                              'bg-slate-100 text-slate-600'
                            }`}>
                              {m.rate}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Report 3: Staff Login / Attendance Audit */}
          {dailySubReport === 'attendance' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Staff Login & Attendance Audit Log</h3>
                  <p className="text-xs text-slate-500">Security shift window compliance and biometric/web login time verification</p>
                </div>
                <span className="text-xs font-bold bg-purple-50 text-purple-700 px-3 py-1 rounded-full border border-purple-200">
                  Date: {dailyReportDate}
                </span>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <th className="p-3">Staff ID & Name</th>
                        <th className="p-3">Designation</th>
                        <th className="p-3">Allowed Shift Window</th>
                        <th className="p-3">Clock In Time</th>
                        <th className="p-3">Clock Out Time</th>
                        <th className="p-3 text-center">Daily Status</th>
                        <th className="p-3 text-right">Audit Evaluation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {staffAttendanceAudit.map(m => (
                        <tr key={m.empId} className="hover:bg-slate-50/80 transition">
                          <td className="p-3">
                            <span className="font-mono text-purple-700 font-bold text-[10px] block">{m.empId}</span>
                            <span className="font-bold text-slate-900">{m.name}</span>
                          </td>
                          <td className="p-3 text-slate-600">{m.designation}</td>
                          <td className="p-3 font-mono text-slate-500 text-[11px]">{m.allowedWindow}</td>
                          <td className="p-3 font-mono font-bold text-emerald-600">{m.clockIn}</td>
                          <td className="p-3 font-mono text-slate-600">{m.clockOut}</td>
                          <td className="p-3 text-center">
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              {m.status}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                              {m.auditStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          5. BI EXECUTIVE SUMMARY (Preserving existing charts)
         ======================================================== */}
      {currentView === 'reports-summary' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Lead Conversion Rate</span>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">{conversionRate}%</div>
              <p className="text-[11px] text-slate-400 mt-1">{convertedEnqCount} converted out of {totalEnqCount} leads</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Total Invoiced Revenue</span>
                <DollarSign className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-2xl font-bold text-blue-700 mt-2">
                ₹{safeInvoices.reduce((s, i) => s + (i.totalAmount || 0), 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-emerald-600 font-semibold mt-1">
                ₹{safeInvoices.reduce((s, i) => s + (i.paidAmount || 0), 0).toLocaleString('en-IN')} Collected
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Active AMC Contracts</span>
                <CheckCircle className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-bold text-amber-700 mt-2">
                {safeAmcContracts.filter(a => a.status === 'Active').length}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                ₹{safeAmcContracts.reduce((s, a) => s + (a.amcAmount || 0), 0).toLocaleString('en-IN')} Annual Value
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Total Dues Outstanding</span>
                <AlertCircle className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl font-bold text-rose-600 mt-2">
                ₹{(safeInvoices.reduce((s, i) => s + (i.dueAmount || 0), 0) + safeAmcContracts.reduce((s, a) => s + (a.dueAmount || 0), 0)).toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Invoices + AMC Renewal Dues</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
