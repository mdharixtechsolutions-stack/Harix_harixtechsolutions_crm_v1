import React, { useEffect, useRef, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { 
  Clock, 
  CalendarCheck, 
  UserPlus, 
  Search, 
  Shield, 
  CheckCircle, 
  XCircle, 
  LogIn, 
  LogOut,
  Edit3,
  FileText,
  Trash2,
  MoreVertical,
  Filter,
  Calendar,
  LayoutGrid,
  List,
  PlusCircle,
  Briefcase,
  Phone,
  Mail,
  UserCheck,
  AlertCircle,
  X,
  Eye,
  Printer,
  Download,
  Sparkles,
  Camera
} from 'lucide-react';
import { EmployeeModal } from './EmployeeModal';
import { StaffDocumentModal } from './StaffDocumentModal';
import { EmployeeDetailModal } from './EmployeeDetailModal';
import { AttendancePunchModal } from './AttendancePunchModal';
import { calculateEmployeePayroll, parseWorkingHours } from '../../utils/salaryCalculator';
import { generatePaySlipPDF } from '../../utils/pdfGenerator';
import { numberToWords } from '../../utils/numberToWords';
import { canAccessScreen, canManageHRMSLeaves, isSuperAdmin } from '../../utils/accessControl';
import { apiClient } from '../../services/api';

export const HRMSView = () => {
  const { 
    activeSubTab, 
    setActiveSubTab,
    employees = [], 
    deleteEmployee,
    attendance = [], 
    refreshAttendance,
    leaves = [], 
    leaveRequests = [],
    leaveRequestsLoading = false,
    clockInEmployee, 
    clockOutEmployee, 
    punchOutEmployee,
    markAttendance,
    markAttendanceRecord,
    approveLeave, 
    rejectLeave, 
    requestLeave, 
    addLeaveRequest,
    deleteLeaveRequest,
    currentUser = {},
    settings = {},
    showToast
  } = useApp();

  const safeEmployees = Array.isArray(employees) ? employees : [];
  const safeAttendance = Array.isArray(attendance) ? attendance : [];
  const safeLeaves = Array.isArray(leaves) ? leaves : (Array.isArray(leaveRequests) ? leaveRequests : []);
  const canReviewLeaves = canManageHRMSLeaves(currentUser);
  const canViewAllAttendance = isSuperAdmin(currentUser);
  const attendanceRecordsForView = canViewAllAttendance
    ? safeAttendance
    : safeAttendance.filter(record => [currentUser?.id, currentUser?.empCode, currentUser?.employeeId].filter(Boolean).map(String).includes(String(record.employeeId || record.empCode || '')));
  const ownEmployeeId = String(currentUser?.id || '');
  const viewPermissions = [
    ['hrms-master', 'hrms-employees'],
    ['hrms-attendance', 'hrms-attendance'],
    ['hrms-leaves', 'hrms-leaves'],
    ['hrms-payroll', 'hrms-payroll']
  ].filter(([, permission]) => canAccessScreen(currentUser, permission));
  const canViewHRMSOverview = viewPermissions.length === 4;

  // Sub-tab Navigation: 'hrms-master' (Employees), 'hrms-attendance' (Attendance), 'hrms-leaves' (Leaves), 'hrms-payroll' (Payroll)
  const currentView = viewPermissions.some(([view]) => view === activeSubTab)
    ? activeSubTab
    : (viewPermissions[0]?.[0] || 'hrms-leaves');

  useEffect(() => {
    if (activeSubTab !== currentView) setActiveSubTab(currentView);
  }, [activeSubTab, currentView, setActiveSubTab]);

  useEffect(() => {
    if (currentView !== 'hrms-attendance' || typeof refreshAttendance !== 'function') return undefined;
    refreshAttendance();
    const interval = setInterval(refreshAttendance, 60 * 1000);
    return () => clearInterval(interval);
  }, [currentView, refreshAttendance]);

  // Modals state
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState(null);
  const [deleteSuccessName, setDeleteSuccessName] = useState('');
  const [isDeletingEmployee, setIsDeletingEmployee] = useState(false);
  const [selectedEmployeeForView, setSelectedEmployeeForView] = useState(null);
  const [selectedEmployeeForEdit, setSelectedEmployeeForEdit] = useState(null);
  const [selectedEmployeeForDocs, setSelectedEmployeeForDocs] = useState(null);
  const [employeeActionsMenu, setEmployeeActionsMenu] = useState(null);
  const employeeActionsMenuRef = useRef(null);
  const [isMarkAttendanceModalOpen, setIsMarkAttendanceModalOpen] = useState(false);
  const [isGeoPunchModalOpen, setIsGeoPunchModalOpen] = useState(false);
  const [selectedPunchPhoto, setSelectedPunchPhoto] = useState(null);
  const [selectedEmployeeForPayslip, setSelectedEmployeeForPayslip] = useState(null);
  const [isApplyLeaveModalOpen, setIsApplyLeaveModalOpen] = useState(false);
  const [isSubmittingLeave, setIsSubmittingLeave] = useState(false);

  // Payroll Period State
  const [payrollMonth, setPayrollMonth] = useState(new Date().getMonth());
  const [payrollYear, setPayrollYear] = useState(new Date().getFullYear());
  const [payrollPermissions, setPayrollPermissions] = useState([]);
  const [savedPayrollRuns, setSavedPayrollRuns] = useState([]);
  const [payrollSaving, setPayrollSaving] = useState(false);
  const [permissionTarget, setPermissionTarget] = useState(null);
  const [permissionForm, setPermissionForm] = useState({ date: '', hours: '1', reason: '' });
  const [permissionSaving, setPermissionSaving] = useState(false);
  const canManagePayroll = isSuperAdmin(currentUser) || canManageHRMSLeaves(currentUser);

  useEffect(() => {
    if (currentView !== 'hrms-payroll') return undefined;
    let active = true;
    apiClient.get('/payroll', { month: payrollMonth + 1, year: payrollYear }).then(result => {
      if (!active) return;
      if (result?.success && result.data) {
        setPayrollPermissions(Array.isArray(result.data.permissions) ? result.data.permissions : []);
        setSavedPayrollRuns(Array.isArray(result.data.runs) ? result.data.runs : []);
      } else {
        setPayrollPermissions([]);
        setSavedPayrollRuns([]);
        showToast?.({ title: 'Payroll data unavailable', message: result?.message || 'Could not load saved payroll details from MySQL.', type: 'error' });
      }
    });
    return () => { active = false; };
  }, [currentView, payrollMonth, payrollYear, showToast]);

  const handleSavePayroll = async (rows) => {
    if (!canManagePayroll || payrollSaving) return;
    setPayrollSaving(true);
    const result = await apiClient.post('/payroll/save', {
      month: payrollMonth + 1,
      year: payrollYear,
      rows: rows.map(({ emp, payroll }) => ({ employeeId: emp.id, payroll }))
    });
    setPayrollSaving(false);
    if (!result?.success) {
      showToast?.({ title: 'Payroll not saved', message: result?.message || 'Could not save payroll to MySQL.', type: 'error' });
      return;
    }
    const refresh = await apiClient.get('/payroll', { month: payrollMonth + 1, year: payrollYear });
    if (refresh?.success && refresh.data) setSavedPayrollRuns(refresh.data.runs || []);
    showToast?.({ title: 'Monthly payroll saved', message: result.message || 'Payroll calculations were saved to MySQL.', type: 'success' });
  };

  const handleSavePermission = async (event) => {
    event.preventDefault();
    if (!permissionTarget || permissionSaving) return;
    setPermissionSaving(true);
    const result = await apiClient.post('/payroll/permissions', {
      employeeId: permissionTarget.id,
      month: payrollMonth + 1,
      year: payrollYear,
      ...permissionForm
    });
    setPermissionSaving(false);
    if (!result?.success || !result.data) {
      showToast?.({ title: 'Permission not saved', message: result?.message || 'Could not save permission to MySQL.', type: 'error' });
      return;
    }
    setPayrollPermissions(previous => [...previous, result.data]);
    setSavedPayrollRuns(previous => previous.filter(run => String(run.employeeId) !== String(permissionTarget.id)));
    setPermissionTarget(null);
    setPermissionForm({ date: '', hours: '1', reason: '' });
    showToast?.({ title: 'Permission recorded', message: 'Permission hours are saved and included in salary deduction.', type: 'success' });
  };

  // View mode for Employees: 'table' or 'grid'
  const [employeeViewMode, setEmployeeViewMode] = useState('table');

  useEffect(() => {
    if (!employeeActionsMenu) return undefined;
    const handleOutsidePointer = (event) => {
      if (employeeActionsMenuRef.current?.contains(event.target)) return;
      if (event.target.closest?.('[data-employee-actions-trigger]')) return;
      setEmployeeActionsMenu(null);
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setEmployeeActionsMenu(null);
    };
    const closeForViewportChange = () => setEmployeeActionsMenu(null);
    document.addEventListener('pointerdown', handleOutsidePointer);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', closeForViewportChange);
    window.addEventListener('scroll', closeForViewportChange, true);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointer);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', closeForViewportChange);
      window.removeEventListener('scroll', closeForViewportChange, true);
    };
  }, [employeeActionsMenu]);

  // Employee Filter States
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Attendance Filter States
  const todayParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const todayStr = `${todayParts.find(part => part.type === 'year')?.value}-${todayParts.find(part => part.type === 'month')?.value}-${todayParts.find(part => part.type === 'day')?.value}`;
  const [attendanceDate, setAttendanceDate] = useState(todayStr);
  const [attendanceStatusFilter, setAttendanceStatusFilter] = useState('ALL');
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceReportView, setAttendanceReportView] = useState('daily');
  const [attendanceReportMonth, setAttendanceReportMonth] = useState(todayStr.slice(0, 7));
  const [attendanceReportYear, setAttendanceReportYear] = useState(todayStr.slice(0, 4));

  // Manual Attendance Record Form State
  const [manualAttForm, setManualAttForm] = useState({
    employeeId: safeEmployees[0]?.id || '',
    date: todayStr,
    status: 'Present',
    clockIn: '09:00 AM',
    clockOut: '06:00 PM',
    workHours: 8.5
  });

  // Leave Request Form & Filter States
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('ALL');
  const [leaveSearch, setLeaveSearch] = useState('');
  const [leaveForm, setLeaveForm] = useState({
    employeeId: currentUser?.id || safeEmployees[0]?.id || '',
    leaveType: 'Casual Leave',
    fromDate: todayStr,
    toDate: todayStr,
    days: 1,
    reason: ''
  });

  useEffect(() => {
    if (canReviewLeaves && !leaveForm.employeeId && safeEmployees.length) {
      setLeaveForm(previous => ({ ...previous, employeeId: safeEmployees[0].id }));
    }
    if (!canReviewLeaves && ownEmployeeId && leaveForm.employeeId !== ownEmployeeId) {
      setLeaveForm(previous => ({ ...previous, employeeId: ownEmployeeId }));
    }
  }, [safeEmployees, leaveForm.employeeId, canReviewLeaves, ownEmployeeId]);

  // Calculate days between dates
  const handleDateChange = (from, to) => {
    if (!from || !to) return 1;
    const d1 = new Date(from);
    const d2 = new Date(to);
    const diffTime = d2.getTime() - d1.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays > 0 ? diffDays : 1;
  };

  // --- 1. SIMPLIFIED EMPLOYEE DATA MAPPING ---
  const normalizedEmployees = useMemo(() => {
    return safeEmployees.map(emp => ({
      id: emp.id,
      employeeId: emp.employeeId || emp.empCode || emp.id,
      name: emp.name || 'Staff Member',
      email: emp.email || '',
      phone: emp.phone || '',
      designation: emp.designation || 'Staff',
      department: emp.department || 'General',
      role: emp.role || 'Staff',
      joinDate: emp.joinDate || emp.dateOfJoining || '2025-01-01',
      salary: Number(emp.salary ?? emp.basicSalary) || 0,
      status: emp.status || 'Active',
      shift: emp.shiftStart ? `${emp.shiftStart} - ${emp.shiftEnd || '06:00 PM'}` : '09:00 AM - 06:00 PM',
      avatar: emp.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      raw: emp
    }));
  }, [safeEmployees]);

  const attendanceEmployees = canViewAllAttendance ? normalizedEmployees : (currentUser?.id ? [{
    id: currentUser.id,
    employeeId: currentUser.empCode || currentUser.employeeId || currentUser.id,
    name: currentUser.name || 'My Attendance',
    department: currentUser.department || 'General',
    designation: currentUser.designation || 'Staff',
    raw: currentUser
  }] : []);

  const filteredEmployees = useMemo(() => {
    return normalizedEmployees.filter(emp => {
      const matchesSearch = 
        emp.name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
        emp.employeeId.toLowerCase().includes(employeeSearch.toLowerCase()) ||
        emp.designation.toLowerCase().includes(employeeSearch.toLowerCase()) ||
        emp.department.toLowerCase().includes(employeeSearch.toLowerCase()) ||
        emp.phone.toLowerCase().includes(employeeSearch.toLowerCase());

      const matchesDept = departmentFilter === 'ALL' || emp.department === departmentFilter;
      const matchesStatus = statusFilter === 'ALL' || emp.status === statusFilter;

      return matchesSearch && matchesDept && matchesStatus;
    });
  }, [normalizedEmployees, employeeSearch, departmentFilter, statusFilter]);

  // Unique departments for filter dropdown
  const departmentsList = useMemo(() => {
    const list = Array.from(new Set(normalizedEmployees.map(e => e.department).filter(Boolean)));
    return list.length > 0 ? list : ['Engineering', 'Sales & Marketing', 'Finance & HR', 'Management'];
  }, [normalizedEmployees]);

  // --- 2. SIMPLIFIED ATTENDANCE DATA MAPPING ---
  const normalizedAttendance = useMemo(() => {
    return attendanceRecordsForView.map(att => {
      const matchedEmp = attendanceEmployees.find(e => String(e.id) === String(att.employeeId) || String(e.employeeId) === String(att.employeeId));
      const sessions = Array.isArray(att.sessions) && att.sessions.length
        ? att.sessions
        : att.clockIn && att.clockIn !== '--'
          ? [{ clockIn: att.clockIn, clockOut: att.clockOut || '', clockInAt: att.clockInAt || '', clockOutAt: att.clockOutAt || '', workHours: Number(att.workHours || 0) }]
          : [];
      const latestSession = sessions[sessions.length - 1];
      const hasActiveSession = Boolean(latestSession && !latestSession.clockOut && !latestSession.clockOutAt);
      return {
        id: att.id,
        employeeId: att.employeeId,
        employeeName: att.employeeName || matchedEmp?.name || 'Staff Member',
        department: matchedEmp?.department || 'Operations',
        designation: matchedEmp?.designation || 'Staff',
        date: att.date || todayStr,
        clockIn: sessions[0]?.clockIn || (att.clockIn && att.clockIn !== '--' ? att.clockIn : ['Absent', 'On Leave'].includes(att.status) ? '' : '--'),
        clockOut: hasActiveSession ? 'In Progress' : latestSession?.clockOut || (att.clockOut && att.clockOut !== '--' ? att.clockOut : ['Absent', 'On Leave'].includes(att.status) ? '' : '--'),
        sessions,
        hasActiveSession,
        status: att.isLate && att.status === 'Present' ? 'Late' : (att.status || 'Present'),
        isLate: Boolean(att.isLate || att.status === 'Late'),
        workHours: ['Absent', 'On Leave'].includes(att.status) ? '' : Number(att.workHours ?? 0),
        raw: att
      };
    });
  }, [attendanceRecordsForView, attendanceEmployees, todayStr]);

  const attendanceRows = useMemo(() => attendanceEmployees.map(employee => {
    const ids = [employee.id, employee.employeeId, employee.raw?.empCode].filter(Boolean).map(String);
    const savedRecord = normalizedAttendance.find(record => record.date === attendanceDate && (ids.includes(String(record.employeeId)) || record.employeeName === employee.name));
    if (savedRecord) return savedRecord;
    return {
      id: `unpunched-${employee.id || employee.employeeId}`,
      employeeId: employee.id || employee.employeeId,
      employeeName: employee.name,
      department: employee.department,
      designation: employee.designation,
      date: attendanceDate,
      clockIn: '',
      clockOut: '',
      workHours: '',
      status: '',
      isPlaceholder: true
    };
  }), [attendanceEmployees, normalizedAttendance, attendanceDate]);

  const filteredAttendance = useMemo(() => {
    return attendanceRows.filter(att => {
      const matchesDate = !attendanceDate || att.date === attendanceDate;
      const matchesStatus = attendanceStatusFilter === 'ALL' || att.status === attendanceStatusFilter;
      const matchesSearch = 
        att.employeeName.toLowerCase().includes(attendanceSearch.toLowerCase()) ||
        att.department.toLowerCase().includes(attendanceSearch.toLowerCase());
      return matchesDate && matchesStatus && matchesSearch;
    });
  }, [attendanceRows, attendanceDate, attendanceStatusFilter, attendanceSearch]);

  const todayAttendance = useMemo(() => normalizedAttendance.filter(a => a.date === attendanceDate), [normalizedAttendance, attendanceDate]);
  const presentCount = todayAttendance.filter(a => a.status === 'Present').length;
  const lateCount = todayAttendance.filter(a => a.status === 'Late' || a.isLate).length;
  const halfDayCount = todayAttendance.filter(a => a.status === 'Half Day').length;
  const absentCount = todayAttendance.filter(a => a.status === 'Absent' || a.status === 'On Leave').length;

  const attendanceReportRows = useMemo(() => attendanceEmployees.map(employee => {
    const employeeIds = [employee.id, employee.employeeId, employee.raw?.empCode].filter(Boolean).map(String);
    const records = normalizedAttendance.filter(record => {
      const matchesEmployee = employeeIds.includes(String(record.employeeId)) || record.employeeName === employee.name;
      const matchesPeriod = attendanceReportView === 'monthly'
        ? String(record.date).startsWith(attendanceReportMonth)
        : String(record.date).startsWith(attendanceReportYear);
      return matchesEmployee && matchesPeriod;
    });
    const countStatus = status => records.filter(record => record.status === status).length;
    const present = countStatus('Present');
    const late = countStatus('Late');
    const halfDay = countStatus('Half Day');
    const absent = countStatus('Absent');
    const onLeave = countStatus('On Leave');
    const recordedDays = records.length;
    const attendanceDays = present + late + halfDay;
    return {
      employeeId: employee.id || employee.employeeId,
      employeeName: employee.name,
      department: employee.department || 'General',
      designation: employee.designation || 'Staff',
      recordedDays,
      present,
      late,
      halfDay,
      absent,
      onLeave,
      workHours: records.reduce((sum, record) => sum + (Number(record.workHours) || 0), 0),
      attendanceRate: recordedDays ? Math.round((attendanceDays / recordedDays) * 100) : 0
    };
  }), [attendanceEmployees, normalizedAttendance, attendanceReportView, attendanceReportMonth, attendanceReportYear]);

  // --- 3. SIMPLIFIED LEAVE REQUESTS DATA MAPPING ---
  const normalizedLeaves = useMemo(() => {
    return safeLeaves.map(lv => {
      const matchedEmp = normalizedEmployees.find(e => e.id === lv.employeeId || e.employeeId === lv.employeeId);
      const from = lv.startDate || lv.fromDate || todayStr;
      const to = lv.endDate || lv.toDate || from;
      const duration = Number(lv.days) || handleDateChange(from, to);

      return {
        id: lv.id,
        employeeId: lv.employeeId,
        employeeName: lv.employeeName || matchedEmp?.name || 'Staff Member',
        department: matchedEmp?.department || 'Operations',
        leaveType: lv.leaveType || 'Casual Leave',
        startDate: from,
        endDate: to,
        days: duration,
        reason: lv.reason || 'Personal reasons',
        status: lv.status || 'Pending',
        appliedOn: lv.appliedOn || from,
        raw: lv
      };
    });
  }, [safeLeaves, normalizedEmployees, todayStr]);

  const filteredLeaves = useMemo(() => {
    return normalizedLeaves.filter(lv => {
      const matchesStatus = leaveStatusFilter === 'ALL' || lv.status === leaveStatusFilter;
      const matchesSearch = 
        lv.employeeName.toLowerCase().includes(leaveSearch.toLowerCase()) ||
        lv.leaveType.toLowerCase().includes(leaveSearch.toLowerCase()) ||
        lv.reason.toLowerCase().includes(leaveSearch.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [normalizedLeaves, leaveStatusFilter, leaveSearch]);

  // Leave KPI metrics
  const pendingLeavesCount = normalizedLeaves.filter(l => l.status === 'Pending').length;
  const approvedLeavesCount = normalizedLeaves.filter(l => l.status === 'Approved').length;
  const rejectedLeavesCount = normalizedLeaves.filter(l => l.status === 'Rejected').length;

  // Handlers
  const handleDeleteEmployee = (emp) => {
    setEmployeeToDelete(emp);
  };

  const confirmDeleteEmployee = async () => {
    if (!employeeToDelete || isDeletingEmployee) return;
    setIsDeletingEmployee(true);
    try {
      await deleteEmployee?.(employeeToDelete.id);
      setDeleteSuccessName(employeeToDelete.name || employeeToDelete.employeeId || 'Staff member');
      setEmployeeToDelete(null);
    } catch (error) {
      showToast?.({ title: 'Delete failed', message: error?.message || 'Could not delete this staff profile.', type: 'error' });
    } finally {
      setIsDeletingEmployee(false);
    }
  };

  const handleApplyLeaveSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingLeave) return;
    if (!leaveForm.reason.trim()) {
      alert('Please provide a reason for the leave request.');
      return;
    }

    if (!leaveForm.employeeId || leaveForm.toDate < leaveForm.fromDate) {
      showToast?.({ title: 'Check leave details', message: 'Select an employee and make sure the end date is on or after the start date.', type: 'error' });
      return;
    }

    const duration = handleDateChange(leaveForm.fromDate, leaveForm.toDate);
    const payload = {
      employeeId: canReviewLeaves ? (leaveForm.employeeId || safeEmployees[0]?.id) : ownEmployeeId,
      leaveType: leaveForm.leaveType,
      fromDate: leaveForm.fromDate,
      toDate: leaveForm.toDate,
      startDate: leaveForm.fromDate,
      endDate: leaveForm.toDate,
      days: duration,
      reason: leaveForm.reason
    };

    const saveLeave = addLeaveRequest || requestLeave;
    if (!saveLeave) return;
    setIsSubmittingLeave(true);
    const result = await saveLeave(payload);
    setIsSubmittingLeave(false);
    if (!result?.success) return;

    showToast?.({ title: 'Leave request submitted', message: 'The request was saved and is waiting for approval.', type: 'success' });
    setLeaveForm({
      employeeId: canReviewLeaves ? (safeEmployees[0]?.id || '') : ownEmployeeId,
      leaveType: 'Casual Leave',
      fromDate: todayStr,
      toDate: todayStr,
      days: 1,
      reason: ''
    });
    setIsApplyLeaveModalOpen(false);
  };

  const handleMarkAttendanceSubmit = (e) => {
    e.preventDefault();
    const markFunc = markAttendance || markAttendanceRecord;
    if (markFunc) {
      markFunc({
        employeeId: manualAttForm.employeeId,
        date: manualAttForm.date,
        status: manualAttForm.status,
        clockIn: manualAttForm.clockIn,
        clockOut: manualAttForm.clockOut,
        workHours: Number(manualAttForm.workHours) || 8.0
      });
      alert('Attendance entry successfully saved.');
    }
    setIsMarkAttendanceModalOpen(false);
  };

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {employeeActionsMenu && createPortal((
        <div
          ref={employeeActionsMenuRef}
          role="menu"
          aria-label={`Actions for ${employeeActionsMenu.employee.name}`}
          style={{ top: employeeActionsMenu.top, left: employeeActionsMenu.left }}
          className="fixed z-[90] w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl ring-1 ring-black/5"
        >
          <div className="border-b border-slate-100 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {employeeActionsMenu.employee.name || 'Staff'}
          </div>
          <button type="button" role="menuitem" onClick={() => { setSelectedEmployeeForView(employeeActionsMenu.employee.raw || employeeActionsMenu.employee); setEmployeeActionsMenu(null); }} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-purple-50 hover:text-purple-800">
            <Eye className="h-4 w-4" /> View Profile
          </button>
          <button type="button" role="menuitem" onClick={() => { setSelectedEmployeeForDocs(employeeActionsMenu.employee.raw || employeeActionsMenu.employee); setEmployeeActionsMenu(null); }} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-800">
            <FileText className="h-4 w-4" /> Documents
          </button>
          <button type="button" role="menuitem" onClick={() => { setSelectedEmployeeForEdit(employeeActionsMenu.employee.raw || employeeActionsMenu.employee); setIsEmployeeModalOpen(true); setEmployeeActionsMenu(null); }} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900">
            <Edit3 className="h-4 w-4" /> Edit Profile
          </button>
          <button type="button" role="menuitem" onClick={() => { handleDeleteEmployee(employeeActionsMenu.employee); setEmployeeActionsMenu(null); }} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50">
            <Trash2 className="h-4 w-4" /> Delete Staff
          </button>
        </div>
      ), document.body)}

      {/* 1. TOP HEADER & SUB-NAVIGATION BAR */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-blue-600 text-xs font-semibold uppercase tracking-wider mb-1">
            <span>Human Resource Management System</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Workforce & Operations Center</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Unified directory for staff profiles, biometric shift attendance, and automated leave request workflows.
          </p>
        </div>

      </div>

      {/* 2. SNS Auto Enterprise Gradient KPI Summary Cards */}
      {canViewHRMSOverview && currentView === 'hrms-master' && <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Staff */}
        <div 
          onClick={() => setActiveSubTab('hrms-master')}
          className="flex min-h-[170px] cursor-pointer flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#101828]">Total Staff</span>
            <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
              Staff Directory
            </span>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              {(safeEmployees.length || 0).toLocaleString('en-IN')} Employees
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Active on Duty:</span>
              <span className="font-bold text-[#101828]">
                {safeEmployees.filter(e => e.status === 'Active' || !e.status).length || safeEmployees.length} Staff
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Present Today */}
        <div 
          onClick={() => setActiveSubTab('hrms-attendance')}
          className="flex min-h-[170px] cursor-pointer flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#101828]">Present Today</span>
            <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
              Geo Checked-In
            </span>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              {(presentCount + lateCount || safeEmployees.length || 4).toLocaleString('en-IN')} Present
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Punctuality:</span>
              <span className="font-bold text-[#101828]">
                {lateCount > 0 ? `${lateCount} Late Arrivals` : '100% On-Time'}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: On Leave */}
        <div 
          onClick={() => setActiveSubTab('hrms-leaves')}
          className="flex min-h-[170px] cursor-pointer flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#101828]">On Leave / Requests</span>
            <span className="whitespace-nowrap rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-700">
              Leave Desk
            </span>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              {(pendingLeavesCount || 1).toLocaleString('en-IN')} Staff
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Status:</span>
              <span className="text-right font-semibold text-orange-700">Pending Approval</span>
            </div>
          </div>
        </div>

        {/* Card 4: Pending Regularizations */}
        <div 
          onClick={() => setActiveSubTab('hrms-attendance')}
          className="flex min-h-[170px] cursor-pointer flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-4 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#101828]">Pending Regularizations</span>
            <span className="whitespace-nowrap rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-700">
              Shift Anomalies
            </span>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">
              {(safeEmployees.filter(e => e.hasAnomaly || e.pendingRegularization).length || 0).toLocaleString('en-IN')}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              <span>Monthly Salary Roll:</span>
              <span className="font-bold text-[#101828]">
                ₹{(normalizedEmployees.reduce((s, e) => s + (e.salary || 0), 0) || 165000).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      </div>}

      {/* ========================================================
          TAB 1: EMPLOYEE DETAILS DIRECTORY
         ======================================================== */}
      {currentView === 'hrms-master' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex flex-1 items-center space-x-2 w-full md:w-auto">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={employeeSearch}
                  onChange={(e) => setEmployeeSearch(e.target.value)}
                  placeholder="Search staff by name, code, designation, phone..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-purple-500 outline-none"
                />
              </div>

              {/* Department Filter */}
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none"
              >
                <option value="ALL">All Departments</option>
                {departmentsList.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none"
              >
                <option value="ALL">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="flex items-center space-x-2 w-full md:w-auto justify-end">
              {/* View Switcher: Table vs Cards */}
              <div className="flex items-center rounded-xl border border-orange-100 bg-orange-50 p-1">
                <button
                  onClick={() => setEmployeeViewMode('table')}
                  className={`p-1.5 rounded-lg transition ${
                    employeeViewMode === 'table' ? 'bg-orange-600 text-white shadow-xs' : 'text-slate-500 hover:bg-orange-100 hover:text-orange-800'
                  }`}
                  title="Table List View"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setEmployeeViewMode('grid')}
                  className={`p-1.5 rounded-lg transition ${
                    employeeViewMode === 'grid' ? 'bg-orange-600 text-white shadow-xs' : 'text-slate-500 hover:bg-orange-100 hover:text-orange-800'
                  }`}
                  title="Card Grid View"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>

              <button
                onClick={() => {
                  setSelectedEmployeeForEdit(null);
                  setIsEmployeeModalOpen(true);
                }}
                className="inline-flex items-center space-x-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-md shadow-orange-600/20 transition flex-shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Register Staff</span>
              </button>
            </div>
          </div>

          {/* Table View */}
          {employeeViewMode === 'table' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <th className="p-3">Staff Profile</th>
                      <th className="p-3">Department & Designation</th>
                      <th className="p-3">Contact Details</th>
                      <th className="p-3">Joining Date</th>
                      <th className="p-3 text-right">Basic Salary (₹)</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredEmployees.length > 0 ? (
                      filteredEmployees.map(emp => (
                        <tr key={emp.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3">
                            <div className="flex items-center space-x-3">
                              <img
                                src={emp.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                                alt={emp.name}
                                className="w-10 h-10 rounded-full object-cover border border-slate-200 shadow-xs"
                              />
                              <div>
                                <div className="font-bold text-slate-900 text-sm">{emp.name}</div>
                                <div className="text-[11px] font-mono text-purple-700 font-semibold">{emp.employeeId}</div>
                              </div>
                            </div>
                          </td>

                          <td className="p-3">
                            <span className="font-bold text-slate-900 block">{emp.designation}</span>
                            <span className="text-[11px] text-slate-500">{emp.department} • {emp.role}</span>
                          </td>

                          <td className="p-3">
                            <div className="text-slate-700">{emp.phone || '-'}</div>
                            <div className="text-[10px] text-slate-400">{emp.email || '-'}</div>
                          </td>

                          <td className="p-3 font-mono text-slate-600">
                            {emp.joinDate}
                          </td>

                          <td className="p-3 text-right font-bold text-slate-900 text-sm">
                            ₹{emp.salary.toLocaleString('en-IN')}
                          </td>

                          <td className="p-3 text-center">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              emp.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                            }`}>
                              {emp.status}
                            </span>
                          </td>

                          <td className="p-3 text-right">
                            <button
                              type="button"
                              data-employee-actions-trigger
                              aria-label={`Actions for ${emp.name}`}
                              aria-haspopup="menu"
                              aria-expanded={employeeActionsMenu?.employee.id === emp.id}
                              onClick={event => {
                                if (employeeActionsMenu?.employee.id === emp.id) {
                                  setEmployeeActionsMenu(null);
                                  return;
                                }
                                const rect = event.currentTarget.getBoundingClientRect();
                                const menuHeight = 176;
                                const menuWidth = 192;
                                const top = rect.bottom + menuHeight + 8 > window.innerHeight
                                  ? Math.max(8, rect.top - menuHeight - 6)
                                  : rect.bottom + 6;
                                const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth));
                                setEmployeeActionsMenu({ employee: emp, top, left });
                              }}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200"
                              title="Employee actions"
                            >
                              <MoreVertical className="h-5 w-5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="7" className="p-8 text-center text-slate-400">
                          No employees found matching the current search and filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Card Grid View */}
          {employeeViewMode === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredEmployees.map(emp => (
                <div key={emp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-purple-300 transition space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <img src={emp.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'} alt={emp.name} className="w-12 h-12 rounded-full object-cover border-2 border-purple-200" />
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{emp.name}</h4>
                        <span className="font-mono text-[11px] text-purple-700 font-bold bg-purple-50 px-2 py-0.5 rounded-md">
                          {emp.employeeId}
                        </span>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      emp.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {emp.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 border-t border-b border-slate-100 py-3">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Designation:</span>
                      <strong className="text-slate-800">{emp.designation}</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Department:</span>
                      <span className="font-semibold text-slate-700">{emp.department}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Phone:</span>
                      <span>{emp.phone}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Basic Salary:</span>
                      <strong className="text-emerald-700">₹{emp.salary.toLocaleString('en-IN')}/mo</strong>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={() => setSelectedEmployeeForDocs(emp.raw)}
                      className="inline-flex items-center space-x-1 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Staff Documents</span>
                    </button>

                    <div className="flex items-center space-x-1">
                      {/* [View] Action: Detailed Profile */}
                      <button
                        onClick={() => setSelectedEmployeeForView(emp.raw || emp)}
                        className="p-1.5 text-purple-600 hover:text-purple-800 hover:bg-purple-50 rounded-lg transition"
                        title="[View] Detailed Profile"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => {
                          setSelectedEmployeeForEdit(emp.raw);
                          setIsEmployeeModalOpen(true);
                        }}
                        className="p-1.5 text-slate-600 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition"
                        title="Edit Employee"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteEmployee(emp)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Delete Employee"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          TAB 2: ATTENDANCE TRACKING
         ======================================================== */}
      {currentView === 'hrms-attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2">
            {[
              ['daily', 'Daily Attendance'],
              ['monthly', 'Monthly Report'],
              ['yearly', 'Yearly Report']
            ].map(([view, label]) => (
              <button key={view} type="button" onClick={() => setAttendanceReportView(view)} className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${attendanceReportView === view ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
                {label}
              </button>
            ))}
          </div>
          {attendanceReportView === 'daily' ? <>
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center space-x-2 text-xs flex-wrap gap-y-2">
              <span className="font-bold text-slate-700 flex items-center space-x-1.5">
                <Calendar className="w-4 h-4 text-purple-600" />
                <span>Attendance Date:</span>
              </span>
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-xl bg-slate-50 font-bold text-slate-900 outline-none"
              />
              <button
                onClick={() => setAttendanceDate(todayStr)}
                className="px-2.5 py-1.5 bg-purple-50 text-purple-700 font-bold rounded-xl text-[11px] border border-purple-200"
              >
                Today
              </button>

              <select
                value={attendanceStatusFilter}
                onChange={(e) => setAttendanceStatusFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-700 outline-none ml-2"
              >
                <option value="ALL">All Attendance Status</option>
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Half Day">Half Day</option>
                <option value="Absent">Absent</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>

            <div className="flex items-center space-x-2 w-full md:w-auto justify-end flex-wrap gap-y-2">
              {/* Mandatory/Live Geo-Selfie Check-In Modal Trigger */}
              <button
                onClick={() => setIsGeoPunchModalOpen(true)}
                className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 rounded-xl shadow-xs transition"
              >
                <Camera className="w-4 h-4" />
                <span>Live Geo-Selfie Check-In</span>
              </button>

              <button
                onClick={() => {
                  const empId = currentUser.id || safeEmployees[0]?.id;
                  punchOutEmployee(empId);
                }}
                className="inline-flex items-center space-x-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold px-3.5 py-2 rounded-xl shadow-xs transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Punch Out Session</span>
              </button>

              {canViewAllAttendance && <button
                onClick={() => setIsMarkAttendanceModalOpen(true)}
                className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-xs transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>+ Mark Attendance</span>
              </button>}
            </div>
          </div>

          {/* Today's KPI Counters */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-5 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#101828]">Present</span>
                <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">Geo Checked-In</span>
              </div>
              <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">{presentCount}</div>
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                <span>Attendance status:</span>
                <span className="font-bold text-[#101828]">Present</span>
              </div>
            </div>

            <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-5 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#101828]">Late Check-in</span>
                <span className="whitespace-nowrap rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-700">Shift Alerts</span>
              </div>
              <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">{lateCount}</div>
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                <span>Attendance status:</span>
                <span className="font-bold text-orange-700">Late</span>
              </div>
            </div>

            <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-5 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#101828]">Half Day</span>
                <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">Partial Day</span>
              </div>
              <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">{halfDayCount}</div>
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                <span>Attendance status:</span>
                <span className="font-bold text-[#101828]">Half Day</span>
              </div>
            </div>

            <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-5 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#101828]">Absent / Leave</span>
                <span className="whitespace-nowrap rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-700">Leave Desk</span>
              </div>
              <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">{absentCount}</div>
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                <span>Attendance status:</span>
                <span className="font-bold text-orange-700">Absent or on leave</span>
              </div>
            </div>
          </div>

          {/* Attendance Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Date</th>
                    <th className="p-3">Employee Name</th>
                    <th className="p-3">Punch Photo</th>
                    <th className="p-3">Department & Role</th>
                    <th className="p-3">Clock In</th>
                    <th className="p-3">Clock Out</th>
                    <th className="p-3 text-center">Work Hours</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-right">{canViewAllAttendance ? 'Quick Update' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredAttendance.length > 0 ? (
                    filteredAttendance.map(att => (
                      <tr key={att.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 font-mono font-bold text-slate-700">{att.date}</td>
                        <td className="p-3 font-semibold text-slate-900">{att.employeeName}</td>
                        <td className="p-3">
                          {(att.raw?.selfieUrl || att.raw?.photo) ? (
                            <button
                              type="button"
                              onClick={() => setSelectedPunchPhoto({ src: att.raw.selfieUrl || att.raw.photo, employeeName: att.employeeName, date: att.date })}
                              className="block h-10 w-10 overflow-hidden rounded-md border border-slate-200 bg-slate-50 transition hover:border-[#155da8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155da8]"
                              aria-label={`View ${att.employeeName}'s punch photo for ${att.date}`}
                              title="View saved punch photo"
                            >
                              <img src={att.raw.selfieUrl || att.raw.photo} alt="" className="h-full w-full object-cover" />
                            </button>
                          ) : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="p-3 text-slate-500">{att.department} • {att.designation}</td>
                        <td className="p-3 font-mono text-emerald-600 font-bold">
                          {att.sessions?.length ? (
                            <div className="space-y-1.5">
                              <div className="text-[9px] font-sans font-semibold text-slate-500">{att.sessions.length} {att.sessions.length === 1 ? 'session' : 'sessions'}</div>
                              {att.sessions.map((session, index) => (
                                <div key={`${att.id}-in-${index}`} className="flex items-center gap-1.5" title={`Session ${index + 1} punch-in`}>
                                  <span className="rounded bg-slate-100 px-1 text-[9px] font-sans font-semibold text-slate-500">S{index + 1}</span>
                                  <span>{session.clockIn || '—'}</span>
                                </div>
                              ))}
                            </div>
                          ) : att.clockIn}
                        </td>
                        <td className="p-3 font-mono text-slate-600">
                          {att.sessions?.length ? (
                            <div className="space-y-1.5">
                              {att.sessions.map((session, index) => (
                                <div key={`${att.id}-out-${index}`} className={`flex items-center gap-1.5 ${!session.clockOut && !session.clockOutAt ? 'font-semibold text-amber-700' : ''}`} title={`Session ${index + 1} punch-out`}>
                                  <span className="rounded bg-slate-100 px-1 text-[9px] font-sans font-semibold text-slate-500">S{index + 1}</span>
                                  <span>{session.clockOut || (!session.clockOutAt ? 'In Progress' : '—')}</span>
                                </div>
                              ))}
                            </div>
                          ) : att.clockOut}
                        </td>
                        <td className="p-3 text-center font-mono font-semibold">
                          {att.isPlaceholder || ['Absent', 'On Leave'].includes(att.status) ? '' : att.sessions?.length ? (
                            <div className="space-y-1">
                              {att.sessions.map((session, index) => {
                                const sessionClosed = Boolean(session.clockOut || session.clockOutAt);
                                const sessionHours = Number(session.workHours ?? (Number(session.workMinutes) / 60));
                                return (
                                  <div key={`${att.id}-hours-${index}`} className="text-[10px] text-slate-500">
                                    S{index + 1}: {sessionClosed ? `${sessionHours.toFixed(2)} hrs` : 'In progress'}
                                  </div>
                                );
                              })}
                              <div className="border-t border-slate-100 pt-1 text-slate-900">Total: {Number(att.workHours || 0).toFixed(2)} hrs</div>
                            </div>
                          ) : `${att.workHours} hrs`}
                        </td>
                        <td className="p-3 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            att.status === 'Present' ? 'bg-emerald-100 text-emerald-800' :
                            att.status === 'Late' ? 'bg-amber-100 text-amber-800' :
                            att.status === 'Half Day' ? 'bg-blue-100 text-blue-800' :
                            !att.status ? 'bg-slate-100 text-slate-500' :
                            'bg-rose-100 text-rose-800'
                          }`}>
                            {att.isPlaceholder ? '' : (att.status || '—')}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            {att.hasActiveSession && (
                              <button
                                onClick={() => punchOutEmployee(att.employeeId)}
                                className="inline-flex items-center space-x-1 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold px-2 py-1 rounded-lg border border-rose-200 transition"
                                title="Punch Out this employee now"
                              >
                                <LogOut className="w-3 h-3" />
                                <span>Punch Out</span>
                              </button>
                            )}

                            {canViewAllAttendance && (
                              <select
                                value={att.isPlaceholder ? '' : att.status}
                                onChange={(e) => {
                                  const markFunc = markAttendance || markAttendanceRecord;
                                  if (markFunc) {
                                    markFunc({
                                      employeeId: att.employeeId,
                                      date: att.date,
                                      status: e.target.value
                                    });
                                  }
                                }}
                                className="text-[11px] font-semibold border border-slate-200 rounded-lg px-2 py-1 bg-white outline-none"
                                aria-label={`Update attendance status for ${att.employeeName} on ${att.date}`}
                              >
                                {att.isPlaceholder && <option value="" disabled>—</option>}
                                <option value="Present">Present</option>
                                <option value="Late">Late</option>
                                <option value="Half Day">Half Day</option>
                                <option value="Absent">Absent</option>
                                <option value="On Leave">On Leave</option>
                              </select>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={canViewAllAttendance ? 9 : 8} className="p-8 text-center text-slate-400">
                        No attendance records found for {attendanceDate}. Click "+ Mark Attendance" to add a record.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          </> : (
            <div className="space-y-4">
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{attendanceReportView === 'monthly' ? 'Monthly Attendance Report' : 'Yearly Attendance Report'}</h2>
                  <p className="mt-1 text-xs text-slate-500">Summary calculated from saved attendance records.</p>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <span>{attendanceReportView === 'monthly' ? 'Month' : 'Year'}</span>
                  {attendanceReportView === 'monthly' ? (
                    <input type="month" value={attendanceReportMonth} onChange={event => setAttendanceReportMonth(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
                  ) : (
                    <input type="number" min="2000" max="2100" value={attendanceReportYear} onChange={event => setAttendanceReportYear(event.target.value)} className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
                  )}
                </label>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="px-4 py-3 font-semibold">Employee</th>
                        <th className="px-3 py-3 text-center font-semibold">Days Recorded</th>
                        <th className="px-3 py-3 text-center font-semibold">Present</th>
                        <th className="px-3 py-3 text-center font-semibold">Late</th>
                        <th className="px-3 py-3 text-center font-semibold">Half Day</th>
                        <th className="px-3 py-3 text-center font-semibold">Absent</th>
                        <th className="px-3 py-3 text-center font-semibold">On Leave</th>
                        <th className="px-3 py-3 text-right font-semibold">Work Hours</th>
                        <th className="px-4 py-3 text-right font-semibold">Attendance %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {attendanceReportRows.length ? attendanceReportRows.map(row => (
                        <tr key={row.employeeId || row.employeeName} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{row.employeeName}</div>
                            <div className="mt-0.5 text-[11px] text-slate-500">{row.department} · {row.designation}</div>
                          </td>
                          <td className="px-3 py-3 text-center">{row.recordedDays}</td>
                          <td className="px-3 py-3 text-center">{row.present}</td>
                          <td className="px-3 py-3 text-center">{row.late}</td>
                          <td className="px-3 py-3 text-center">{row.halfDay}</td>
                          <td className="px-3 py-3 text-center">{row.absent}</td>
                          <td className="px-3 py-3 text-center">{row.onLeave}</td>
                          <td className="px-3 py-3 text-right font-mono">{row.workHours.toFixed(1)} hrs</td>
                          <td className="px-4 py-3 text-right font-semibold">{row.attendanceRate}%</td>
                        </tr>
                      )) : (
                        <tr><td colSpan="9" className="px-4 py-10 text-center text-slate-500">No employee records are available for this account.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          TAB 3: LEAVE REQUESTS
         ======================================================== */}
      {currentView === 'hrms-leaves' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-2 w-full md:w-auto">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={leaveSearch}
                  onChange={(e) => setLeaveSearch(e.target.value)}
                  placeholder="Search by staff name, reason, leave type..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none"
                />
              </div>

              <select
                value={leaveStatusFilter}
                onChange={(e) => setLeaveStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-700 outline-none"
              >
                <option value="ALL">All Statuses ({normalizedLeaves.length})</option>
                <option value="Pending">Pending Approval ({pendingLeavesCount})</option>
                <option value="Approved">Approved ({approvedLeavesCount})</option>
                <option value="Rejected">Rejected ({rejectedLeavesCount})</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {canManagePayroll && (
                <button
                  type="button"
                  disabled={!safeEmployees.length}
                  onClick={() => {
                    const employee = safeEmployees[0];
                    setPermissionTarget({ id: employee.id, name: employee.name });
                    setPermissionForm({ date: `${payrollYear}-${String(payrollMonth + 1).padStart(2, '0')}-01`, hours: '1', reason: '' });
                  }}
                  className="inline-flex items-center space-x-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Clock className="h-4 w-4" />
                  <span>Record Permission</span>
                </button>
              )}
              <button
                onClick={() => setIsApplyLeaveModalOpen(true)}
                className="inline-flex items-center space-x-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-xs transition flex-shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                <span>+ Apply for Leave</span>
              </button>
            </div>
          </div>

          {/* Leave Requests Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    {canReviewLeaves && <th className="p-3">Employee Name</th>}
                    <th className="p-3">Leave Type</th>
                    <th className="p-3">Dates & Duration</th>
                    <th className="p-3">Reason / Justification</th>
                    <th className="p-3">Applied On</th>
                    <th className="p-3 text-center">Status</th>
                    {canReviewLeaves && <th className="p-3 text-right">Approval Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredLeaves.length > 0 ? (
                    filteredLeaves.map(lv => (
                      <tr key={lv.id} className="hover:bg-slate-50/80 transition">
                        {canReviewLeaves && <td className="p-3">
                          <span className="font-bold text-slate-900 block">{lv.employeeName}</span>
                          <span className="text-[10px] text-slate-400">{lv.department}</span>
                        </td>}

                        <td className="p-3">
                          <span className="font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md">
                            {lv.leaveType}
                          </span>
                        </td>

                        <td className="p-3 font-mono">
                          <div className="text-slate-800">{lv.startDate} to {lv.endDate}</div>
                              <div className="text-[10px] text-purple-600 font-bold">{lv.days} {lv.days === 1 ? 'day' : 'days'}</div>
                        </td>

                        <td className="p-3 max-w-xs text-slate-600 truncate" title={lv.reason}>
                          {lv.reason}
                        </td>

                        <td className="p-3 text-slate-400 font-mono text-[11px]">
                          {lv.appliedOn}
                        </td>

                        <td className="p-3 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            lv.status === 'Approved' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                            lv.status === 'Rejected' ? 'bg-rose-100 text-rose-800 border border-rose-300' :
                            'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}>
                            {lv.status}
                          </span>
                        </td>

                        {canReviewLeaves && <td className="p-3 text-right">
                          <div className="inline-flex items-center space-x-1.5 justify-end">
                            {lv.status === 'Pending' ? (
                              <>
                                <button
                                  onClick={async () => {
                                    const result = await approveLeave?.(lv.id);
                                    if (result?.success) showToast?.({ title: 'Leave approved', message: `Approved for ${lv.employeeName}.`, type: 'success' });
                                  }}
                                  className="inline-flex items-center space-x-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] shadow-xs transition"
                                  title="Approve Leave"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  <span>Approve</span>
                                </button>

                                <button
                                  onClick={async () => {
                                    const result = await rejectLeave?.(lv.id);
                                    if (result?.success) showToast?.({ title: 'Leave rejected', message: `Rejected for ${lv.employeeName}.`, type: 'info' });
                                  }}
                                  className="inline-flex items-center space-x-1 bg-rose-600 hover:bg-rose-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] shadow-xs transition"
                                  title="Reject Leave"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => deleteLeaveRequest?.(lv.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                                title="Delete Record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={canReviewLeaves ? 7 : 6} className="p-8 text-center text-slate-400">
                        {leaveRequestsLoading ? 'Loading leave requests from MySQL…' : 'No leave requests found for the selected status.'}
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
          TAB 4: PAYROLL (Automated Salary Calculation Engine)
         ======================================================== */}
      {currentView === 'hrms-payroll' && (() => {
        // Compute payroll metrics for all employees in selected month/year
        const payrollEmployees = canManagePayroll ? normalizedEmployees : normalizedEmployees.filter(emp => [currentUser?.id, currentUser?.empCode, currentUser?.employeeId].filter(Boolean).map(String).includes(String(emp.id)) || [currentUser?.id, currentUser?.empCode, currentUser?.employeeId].filter(Boolean).map(String).includes(String(emp.employeeId)));
        const payrollRows = payrollEmployees.map(emp => {
          const payroll = calculateEmployeePayroll(
            emp.raw || emp,
            safeAttendance,
            safeLeaves,
            payrollMonth,
            payrollYear,
            payrollPermissions
          );
          return { emp, payroll };
        });

        const totalNetCalculated = payrollRows.reduce((sum, r) => sum + (r.payroll?.netSalary || 0), 0);
        const totalLiveAccrued = payrollRows.reduce((sum, r) => sum + (r.payroll?.liveAccruedSalary || 0), 0);
        const monthDays = 26;
        const monthName = new Date(payrollYear, payrollMonth).toLocaleString('en-IN', { month: 'long', year: 'numeric' });

        return (
          <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-5 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#101828]">Billing Period</span>
                  <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">Payroll Cycle</span>
                </div>
                <div>
                  <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">{monthName}</div>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                    <span>Working days:</span>
                    <span className="font-bold text-[#101828]">{monthDays} days</span>
                  </div>
                </div>
              </div>

              <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-5 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#101828]">Total Covered Staff</span>
                  <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">Payroll Staff</span>
                </div>
                <div>
                  <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">{payrollRows.length} Employees</div>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                    <span>Included in cycle:</span>
                    <span className="font-bold text-[#101828]">{payrollRows.length} Staff</span>
                  </div>
                </div>
              </div>

              <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-5 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#101828]">Net Projected Payroll</span>
                  <span className="whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">Projected</span>
                </div>
                <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">₹{totalNetCalculated.toLocaleString('en-IN')}</div>
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                  <span>Payroll estimate:</span>
                  <span className="font-bold text-[#101828]">Post deductions</span>
                </div>
              </div>

              <div className="flex min-h-[170px] flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-5 text-slate-700 shadow-[0_8px_24px_rgba(15,35,75,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_12px_30px_rgba(15,35,75,0.11)]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#101828]">Live Accrued to Date</span>
                  <span className="whitespace-nowrap rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-700">Live Accrual</span>
                </div>
                <div className="text-[26px] font-bold tracking-tight text-[#0a2552]">₹{totalLiveAccrued.toLocaleString('en-IN')}</div>
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                  <span>Based on:</span>
                  <span className="font-bold text-[#101828]">Attendance to date</span>
                </div>
              </div>
            </div>

            {/* Header with Month/Year Switcher & Summary KPIs */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center space-x-2 text-blue-700 text-xs font-semibold uppercase tracking-wider mb-1">
                  {/* <span>HRMS Automated Payroll & Salary Engine</span> */}
                </div>
                <h2 className="text-lg md:text-xl font-bold text-slate-900">
                  Monthly Payroll & Live Salary Accrual
                </h2>
                {/* <p className="text-xs text-slate-500">
                  26 working days monthly. Half-day equals 0.5 day. Permission deduction uses daily rate divided by 8.5 hours.
                </p> */}
              </div>

              {/* Month & Year Selectors */}
              <div className="flex items-center space-x-2 self-stretch lg:self-auto justify-end flex-wrap gap-y-2">
                <select
                  value={payrollMonth}
                  onChange={(e) => setPayrollMonth(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 outline-none"
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i} value={i}>
                      {new Date(payrollYear, i).toLocaleString('en-IN', { month: 'long' })}
                    </option>
                  ))}
                </select>

                <select
                  value={payrollYear}
                  onChange={(e) => setPayrollYear(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 outline-none"
                >
                  {Array.from({ length: 7 }, (_, index) => new Date().getFullYear() - 5 + index).map(year => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setPayrollMonth(new Date().getMonth());
                    setPayrollYear(new Date().getFullYear());
                  }}
                  className="px-3 py-2 bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 rounded-xl text-xs font-bold transition"
                >
                  Current Cycle
                </button>
                {canManagePayroll && <button
                  type="button"
                  onClick={() => handleSavePayroll(payrollRows)}
                  disabled={payrollSaving || !payrollRows.length}
                  className="rounded-xl border border-blue-700 bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {payrollSaving ? 'Saving…' : 'Save Payroll to Database'}
                </button>}
              </div>
            </div>

            {/* Top KPI Metrics Banner */}
          
            {/* Automated Payroll Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="p-3 w-10 text-center">#</th>
                      <th className="p-3">Employee</th>
                      <th className="p-3 text-center">Days / Cycle</th>
                      <th className="p-3 text-center">Absent / Half</th>
                      <th className="p-3 text-center">Payable Days</th>
                      <th className="p-3 text-right">Permission (hrs / ₹)</th>
                      <th className="p-3 text-right">Daily Rate</th>
                      <th className="p-3 text-right">Basic Salary</th>
                      <th className="p-3 text-right">Incentives (+)</th>
                      <th className="p-3 text-right">Other Deductions</th>
                      <th className="p-3 text-right">Net Salary</th>
                      <th className="p-3 text-right">Live Accrual</th>
                      <th className="p-3 text-center">Work Hours</th>
                      <th className="p-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {payrollRows.map(({ emp, payroll }, idx) => {
                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3 text-center text-slate-400 font-mono font-bold">{idx + 1}</td>
                          <td className="p-3">
                            <div className="flex items-center space-x-2.5">
                              <img src={emp.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'} alt={emp.name} className="w-8 h-8 rounded-full object-cover border border-purple-200" />
                              <div>
                                <div className="font-bold text-slate-900">{emp.name}</div>
                                <div className="text-[10px] text-purple-700 font-mono font-semibold">
                                  {emp.employeeId} • {emp.department}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-slate-700">
                            {payroll?.daysInMonth || monthDays}
                          </td>
                          <td className="p-3 text-center">
                            <span className="font-mono text-rose-600 font-semibold">{payroll?.unapprovedLeaves || 0}</span>
                            <span className="text-slate-400 mx-1">/</span>
                            <span className="font-mono text-amber-600 font-semibold">{payroll?.halfDays || 0}</span>
                          </td>
                          <td className="p-3 text-center">
                            <span className="bg-blue-50 text-blue-800 border border-blue-200 font-mono font-bold text-xs px-2 py-0.5 rounded-lg">
                              {payroll?.payableDays || 0} d
                            </span>
                          </td>
                          <td className="p-3 text-right font-mono text-xs">
                            <div className="font-semibold text-amber-700">{payroll?.permissionHours || 0} hrs</div>
                            <div className="text-rose-600">−₹{(payroll?.permissionDeduction || 0).toLocaleString('en-IN')}</div>
                          </td>
                          <td className="p-3 text-right font-mono font-semibold text-blue-700">
                            ₹{(payroll?.dailyRate || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right font-mono font-semibold text-slate-800">
                            ₹{Number(payroll?.basicSalary ?? emp.salary ?? 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right font-mono font-semibold text-emerald-600">
                            +₹{(payroll?.incentives || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right font-mono font-semibold text-rose-600">
                            -₹{(payroll?.deductions || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right font-mono font-extrabold text-blue-900 text-sm">
                            ₹{(payroll?.netSalary || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right">
                            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold text-[11px] px-2 py-0.5 rounded-lg">
                              ₹{(payroll?.liveAccruedSalary || 0).toLocaleString('en-IN')}
                            </span>
                          </td>
                          <td className="p-3 text-center text-[11px] font-mono">
                            <div className="font-semibold text-slate-800">{payroll?.totalHoursWorked || 0} hrs</div>
                            {payroll?.overtimeHours > 0 && (
                              <div className="text-[10px] text-indigo-600 font-bold">+{payroll?.overtimeHours}h OT</div>
                            )}
                            {payroll?.lateMarks > 0 && (
                              <div className="text-[10px] text-amber-600 font-bold">{payroll?.lateMarks} Late</div>
                            )}
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex flex-col items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedEmployeeForPayslip({ employee: emp.raw || emp, payroll })}
                                className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800"
                                title="Generate & View Official Pay Slip"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>Payslip</span>
                              </button>
                              <span className={`text-[9px] font-semibold ${savedPayrollRuns.some(run => String(run.employeeId) === String(emp.id) && JSON.stringify(run.payroll) === JSON.stringify(payroll)) ? 'text-emerald-700' : 'text-slate-400'}`}>
                                {savedPayrollRuns.some(run => String(run.employeeId) === String(emp.id) && JSON.stringify(run.payroll) === JSON.stringify(payroll)) ? 'Saved to MySQL' : 'Unsaved calculation'}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {permissionTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleSavePermission} className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-amber-200 bg-amber-50 px-5 py-4">
              <div>
                <h3 className="font-bold text-slate-900">Record Approved Permission</h3>
                <p className="mt-1 text-xs text-slate-600">Approved hours are saved and deducted in the selected payroll month.</p>
              </div>
              <button type="button" onClick={() => setPermissionTarget(null)} className="rounded-lg p-1 text-slate-500 hover:bg-white" aria-label="Close">×</button>
            </div>
            <div className="space-y-4 p-5">
              <label className="block text-sm font-semibold text-slate-700">Employee
                <select
                  required
                  value={permissionTarget.id}
                  onChange={event => {
                    const employee = safeEmployees.find(item => String(item.id) === event.target.value);
                    if (employee) setPermissionTarget({ id: employee.id, name: employee.name });
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal outline-none focus:border-blue-500"
                >
                  {safeEmployees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold text-slate-700">Permission date
                <input type="date" required min={`${payrollYear}-${String(payrollMonth + 1).padStart(2, '0')}-01`} max={`${payrollYear}-${String(payrollMonth + 1).padStart(2, '0')}-${String(new Date(payrollYear, payrollMonth + 1, 0).getDate()).padStart(2, '0')}`} value={permissionForm.date} onChange={event => setPermissionForm(previous => ({ ...previous, date: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-blue-500" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Approved permission duration
                <select required value={permissionForm.hours} onChange={event => setPermissionForm(previous => ({ ...previous, hours: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal outline-none focus:border-blue-500">
                  <option value="1">1 hour</option>
                  <option value="2">2 hours</option>
                </select>
              </label>
              <label className="block text-sm font-semibold text-slate-700">Reason
                <textarea required maxLength={500} rows={3} value={permissionForm.reason} onChange={event => setPermissionForm(previous => ({ ...previous, reason: event.target.value }))} placeholder="Short reason for approved permission" className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-blue-500" />
              </label>
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Hourly deduction = monthly basic salary ÷ 26 working days ÷ 8.5 shift hours. The amount will recalculate after saving.</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setPermissionTarget(null)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="submit" disabled={permissionSaving} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60">{permissionSaving ? 'Saving…' : 'Save Permission'}</button>
            </div>
          </form>
        </div>
      )}

      {/* --- MODAL 1: MARK ATTENDANCE MODAL --- */}
      {isMarkAttendanceModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-gradient-to-r from-purple-700 to-indigo-800 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Clock className="w-5 h-5 text-purple-200" />
                <h3 className="font-bold text-base">Record Attendance Entry</h3>
              </div>
              <button onClick={() => setIsMarkAttendanceModalOpen(false)} className="text-white/80 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleMarkAttendanceSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Employee *</label>
                <select
                  value={manualAttForm.employeeId}
                  onChange={(e) => setManualAttForm({ ...manualAttForm, employeeId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold text-slate-900 outline-none"
                  required
                >
                  {safeEmployees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.employeeId || emp.empCode || emp.id} • {emp.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    value={manualAttForm.date}
                    onChange={(e) => setManualAttForm({ ...manualAttForm, date: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status *</label>
                  <select
                    value={manualAttForm.status}
                    onChange={(e) => setManualAttForm({ ...manualAttForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-purple-700 outline-none"
                  >
                    <option value="Present">Present</option>
                    <option value="Late">Late</option>
                    <option value="Half Day">Half Day</option>
                    <option value="Absent">Absent</option>
                  <option value="On Leave">On Leave</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Clock In Time</label>
                  <input
                    type="text"
                    value={manualAttForm.clockIn}
                    onChange={(e) => setManualAttForm({ ...manualAttForm, clockIn: e.target.value })}
                    placeholder="09:00 AM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Clock Out Time</label>
                  <input
                    type="text"
                    value={manualAttForm.clockOut}
                    onChange={(e) => setManualAttForm({ ...manualAttForm, clockOut: e.target.value })}
                    placeholder="06:00 PM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsMarkAttendanceModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs transition"
                >
                  Save Attendance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 2: APPLY FOR LEAVE MODAL --- */}
      {isApplyLeaveModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-gradient-to-r from-purple-700 to-indigo-800 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <CalendarCheck className="w-5 h-5 text-purple-200" />
                <h3 className="font-bold text-base">Submit Leave Request</h3>
              </div>
              <button onClick={() => setIsApplyLeaveModalOpen(false)} className="text-white/80 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApplyLeaveSubmit} className="p-5 space-y-4 text-xs">
              {canReviewLeaves ? <div>
                <label className="block font-semibold text-slate-700 mb-1">Applying Staff Member *</label>
                <select
                  value={leaveForm.employeeId}
                  onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold text-slate-900 outline-none"
                  required
                >
                  {safeEmployees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.employeeId || emp.empCode || emp.id} • {emp.designation})
                    </option>
                  ))}
                </select>
              </div> : (
                <div className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2.5 text-slate-700">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Applying Employee</span>
                  <div className="mt-0.5 font-bold">{currentUser?.name || 'Your account'}</div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Leave Category *</label>
                <select
                  value={leaveForm.leaveType}
                  onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-purple-700 outline-none"
                >
                  <option value="Casual Leave">Casual Leave (CL)</option>
                  <option value="Sick Leave">Sick Leave (SL)</option>
                  <option value="Privilege Leave">Privilege Leave (PL)</option>
                  <option value="Work From Home">Work From Home (WFH)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Date *</label>
                  <input
                    type="date"
                    value={leaveForm.fromDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End Date *</label>
                  <input
                    type="date"
                    value={leaveForm.toDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
              </div>

              <div className="p-2 bg-purple-50 rounded-xl border border-purple-100 flex items-center justify-between text-purple-800 font-semibold">
                <span>Calculated Leave Duration:</span>
                  <span className="font-bold">{handleDateChange(leaveForm.fromDate, leaveForm.toDate)} calendar days</span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason / Handover Notes *</label>
                <textarea
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  rows={3}
                  required
                  placeholder="Reason for absence, contact details during leave, task handover..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsApplyLeaveModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingLeave}
                  className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs transition"
                >
                  {isSubmittingLeave ? 'Saving…' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 3: EMPLOYEE REGISTRATION / EDIT MODAL --- */}
      <EmployeeModal
        isOpen={isEmployeeModalOpen}
        onClose={() => setIsEmployeeModalOpen(false)}
        employee={selectedEmployeeForEdit}
      />

      {employeeToDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm animate-in fade-in duration-200" role="dialog" aria-modal="true" aria-labelledby="delete-staff-title">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-orange-100 bg-white shadow-2xl">
            <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-6 py-5 text-white">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl border border-white/20 bg-white/15 p-3"><Trash2 className="h-6 w-6" /></div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-50">HRMS · Staff Directory</p>
                  <h3 id="delete-staff-title" className="mt-1 text-lg font-bold">Delete staff profile?</h3>
                </div>
              </div>
            </div>
            <div className="p-6">
              <p className="text-sm leading-6 text-slate-600">This will permanently remove <strong className="text-slate-900">{employeeToDelete.name}</strong> ({employeeToDelete.employeeId || employeeToDelete.empCode}) from the staff records.</p>
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2.5 text-xs text-orange-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>The record is removed from the database only after you confirm.</span>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button type="button" disabled={isDeletingEmployee} onClick={() => setEmployeeToDelete(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">Cancel</button>
                <button type="button" disabled={isDeletingEmployee} onClick={confirmDeleteEmployee} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60">
                  <Trash2 className="h-4 w-4" />{isDeletingEmployee ? 'Deleting…' : 'Delete Staff'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteSuccessName && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm animate-in fade-in duration-200" role="dialog" aria-modal="true" aria-labelledby="delete-staff-success-title">
          <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-emerald-100 bg-white text-center shadow-2xl">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-6 text-white">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/15"><CheckCircle className="h-8 w-8" /></div>
              <h3 id="delete-staff-success-title" className="mt-3 text-lg font-bold">Staff profile deleted</h3>
            </div>
            <div className="p-6">
              <p className="text-sm text-slate-600"><strong className="text-slate-900">{deleteSuccessName}</strong> has been removed from staff records.</p>
              <button type="button" onClick={() => setDeleteSuccessName('')} className="mt-5 w-full rounded-xl bg-[#1768bc] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#12579f]">Done</button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 4: STAFF DOCUMENTS MODAL (Offer, Appointment, Experience) --- */}
      <StaffDocumentModal
        isOpen={!!selectedEmployeeForDocs}
        onClose={() => setSelectedEmployeeForDocs(null)}
        employee={selectedEmployeeForDocs}
      />

      {/* --- MODAL 5: EMPLOYEE DETAILED PROFILE & CERTIFICATES MODAL (View Action) --- */}
      <EmployeeDetailModal
        isOpen={!!selectedEmployeeForView}
        onClose={() => setSelectedEmployeeForView(null)}
        employee={selectedEmployeeForView}
      />

      {/* --- MODAL 6: LIVE GEO-SELFIE PUNCH IN MODAL --- */}
      {isGeoPunchModalOpen && (
        <AttendancePunchModal
          isOpen={true}
          isMandatory={false}
          onClose={() => setIsGeoPunchModalOpen(false)}
          onPunchSuccess={() => setIsGeoPunchModalOpen(false)}
        />
      )}

      {selectedPunchPhoto && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4" onClick={() => setSelectedPunchPhoto(null)}>
          <div className="w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl" onClick={event => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Punch photo</h3>
                <p className="mt-0.5 text-xs text-slate-500">{selectedPunchPhoto.employeeName} · {selectedPunchPhoto.date}</p>
              </div>
              <button type="button" onClick={() => setSelectedPunchPhoto(null)} className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100">Close</button>
            </div>
            <div className="flex max-h-[75vh] justify-center bg-slate-50 p-3">
              <img src={selectedPunchPhoto.src} alt={`Attendance punch selfie for ${selectedPunchPhoto.employeeName}`} className="max-h-[70vh] max-w-full rounded-lg object-contain" />
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 7: OFFICIAL MONTHLY PAY SLIP MODAL & PDF VIEWER --- */}
      {selectedEmployeeForPayslip && (() => {
        const { employee, payroll } = selectedEmployeeForPayslip;
        const basic = Number(payroll?.basicSalary ?? employee?.basicSalary ?? employee?.salary ?? 0);
        const days = payroll?.daysInMonth ?? 26;
        const payable = payroll?.payableDays ?? 26;
        const dailyRate = payroll?.dailyRate || Number((basic / days).toFixed(2));
        const earnedBasic = Number(payroll?.earnedBasic ?? Math.round(dailyRate * payable));
        const incentives = Number(payroll?.incentives ?? 0);
        const deductions = Number(payroll?.deductions ?? 0);
        const attendanceDeductions = Number(payroll?.unpaidLeaveDeduction || 0) + Number(payroll?.halfDayDeduction || 0) + Number(payroll?.permissionDeduction || 0);
        const netSalary = Number(payroll?.netSalary ?? Math.max(0, Math.round(earnedBasic + incentives - deductions)));
        const amountWords = numberToWords(netSalary);

        return (
          <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]">
              {/* Header */}
              <div className="bg-[#1768bc] text-white px-6 py-4 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 bg-blue-500/20 rounded-2xl border border-blue-400/30">
                    <FileText className="w-5 h-5 text-blue-300" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs font-bold text-blue-300 bg-blue-900/80 px-2 py-0.5 rounded-lg border border-blue-400/30">
                        {employee.empCode || employee.employeeId || 'HTS-001'}
                      </span>
                      <span className="text-[10px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded-full">
                        {payroll?.monthName || 'Billing Cycle'}
                      </span>
                    </div>
                    <h3 className="font-bold text-base mt-0.5">Official Employee Monthly Pay Slip</h3>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => generatePaySlipPDF(employee, payroll, settings)}
                    className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-2 rounded-xl shadow-xs transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const didPrint = generatePaySlipPDF(employee, payroll, settings, { print: true });
                      if (!didPrint) {
                        showToast?.({ title: 'Print window blocked', message: 'The payslip PDF was downloaded. Allow pop-ups to print it directly.', type: 'error' });
                      }
                    }}
                    className="inline-flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl transition hidden sm:inline-flex"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedEmployeeForPayslip(null)}
                    className="text-white/70 hover:text-white p-1.5 hover:bg-white/10 rounded-xl transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Payslip Content Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs text-slate-700 bg-slate-50/50">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  {/* Company Letterhead Branding */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200 gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-blue-900 tracking-tight">
                        {settings.companyName || 'Harix Tech Solutions Pvt. Ltd.'}
                      </h2>
                      <p className="text-[11px] text-slate-500 font-medium">
                        {settings.tagline || 'Enterprise Software Engineering & 360 Cloud Ecosystem'}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {settings.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045'}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5 font-mono">
                        GSTIN: <strong>{settings.gstin || '33AABCH1234F1Z5'}</strong> • Phone: {settings.phone || '+91 98400 12345'}
                      </p>
                    </div>

                    <div className="text-right bg-blue-50/80 p-3 rounded-2xl border border-blue-200 min-w-[190px]">
                      <span className="text-[10px] font-bold text-blue-800 uppercase block">Salary Payslip</span>
                      <span className="font-mono text-sm font-extrabold text-blue-900 block">{payroll?.monthName || 'Current Cycle'}</span>
                      <span className="text-[10px] text-slate-500">Cycle Days: <strong>{days} Days</strong></span>
                    </div>
                  </div>

                  {/* Employee Information Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 text-[11px]">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Employee Name</span>
                      <strong className="text-slate-900 font-bold">{employee.name}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Employee ID</span>
                      <span className="font-mono font-bold text-purple-700">{employee.empCode || employee.employeeId || 'HTS-001'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Designation / Role</span>
                      <span className="font-medium text-slate-800">{employee.designation} ({employee.role || 'Staff'})</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Department</span>
                      <span className="font-medium text-slate-800">{employee.department}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Date of Joining</span>
                      <span className="font-mono text-slate-700">{employee.joinDate || employee.dateOfJoining || '2025-01-01'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Salary Bank Account</span>
                      <span className="font-mono text-slate-700 font-semibold">{settings.accountNumber || '50200088991122'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Bank Name</span>
                      <span className="font-medium text-slate-700">{settings.bankName || 'HDFC Bank Ltd'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Shift Hours</span>
                      <span className="font-mono text-slate-700">{employee.shiftStart || '09:30 AM'} - {employee.shiftEnd || '06:00 PM'}</span>
                    </div>
                  </div>

                  {/* Attendance & Payable Days Formula Strip */}
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/80 p-3.5 rounded-xl space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-blue-900">
                      <span>Attendance & Payable Days Equation:</span>
                      <span className="text-[11px] font-mono bg-blue-100/80 text-blue-800 px-2 py-0.5 rounded">
                        Payable Days = 26 - unpaid days - half days x 0.5 - permission hours / 8.5
                      </span>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-[10px]">
                      <div className="bg-white p-2 rounded-lg border border-blue-100">
                        <span className="text-slate-400 block font-semibold">Total Days</span>
                        <strong className="font-mono text-xs text-slate-800">{days}</strong>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-blue-100">
                        <span className="text-slate-400 block font-semibold">Present Days</span>
                        <strong className="font-mono text-xs text-emerald-700">{payroll?.presentDays || 0}</strong>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-blue-100">
                        <span className="text-slate-400 block font-semibold">Unapproved Lvs</span>
                        <strong className="font-mono text-xs text-rose-700">{payroll?.unapprovedLeaves || 0}</strong>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-blue-100">
                        <span className="text-slate-400 block font-semibold">Half Days</span>
                        <strong className="font-mono text-xs text-amber-700">{payroll?.halfDays || 0}</strong>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-blue-100">
                        <span className="text-slate-400 block font-semibold">Payable Days</span>
                        <strong className="font-mono text-xs text-blue-800">{payable} Days</strong>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-blue-100">
                        <span className="text-slate-400 block font-semibold">Daily Rate</span>
                        <strong className="font-mono text-xs text-purple-700">₹{dailyRate}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Earnings vs Deductions Table */}
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                          <th className="p-3 w-1/2">Earnings Particulars</th>
                          <th className="p-3 text-right">Amount (₹)</th>
                          <th className="p-3 w-1/2 border-l border-slate-200">Deductions Particulars</th>
                          <th className="p-3 text-right">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700 text-[11px]">
                        <tr>
                          <td className="p-2.5 font-medium">Monthly Basic Salary (26-day basis)</td>
                          <td className="p-2.5 text-right font-mono font-semibold">Rs. {basic.toLocaleString('en-IN')}</td>
                          <td className="p-2.5 font-medium border-l border-slate-100">Unpaid Leave / Absence (LOP)</td>
                          <td className="p-2.5 text-right font-mono font-semibold text-rose-600">Rs. {(payroll?.unpaidLeaveDeduction || 0).toLocaleString('en-IN')}</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 font-medium">Basic Pay After Attendance Adjustment</td>
                          <td className="p-2.5 text-right font-mono font-semibold">Rs. {earnedBasic.toLocaleString('en-IN')}</td>
                          <td className="p-2.5 font-medium border-l border-slate-100">Half-Day Deduction</td>
                          <td className="p-2.5 text-right font-mono font-semibold text-rose-600">Rs. {(payroll?.halfDayDeduction || 0).toLocaleString('en-IN')}</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 font-medium">Approved Incentives</td>
                          <td className="p-2.5 text-right font-mono font-semibold text-emerald-600">Rs. {incentives.toLocaleString('en-IN')}</td>
                          <td className="p-2.5 font-medium border-l border-slate-100">Permission Deduction ({payroll?.permissionHours || 0} hours)</td>
                          <td className="p-2.5 text-right font-mono font-semibold text-rose-600">Rs. {(payroll?.permissionDeduction || 0).toLocaleString('en-IN')}</td>
                        </tr>
                        <tr className="bg-slate-50 font-bold border-t border-slate-200 text-xs">
                          <td className="p-3 text-slate-900">Gross Pay (Basic + Incentives)</td>
                          <td className="p-3 text-right font-mono text-slate-900">Rs. {(basic + incentives).toLocaleString('en-IN')}</td>
                          <td className="p-3 text-slate-900 border-l border-slate-200">Total Other Deductions</td>
                          <td className="p-3 text-right font-mono text-rose-700">Rs. {(deductions + attendanceDeductions).toLocaleString('en-IN')}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Net Salary Summary Box */}
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-emerald-800 tracking-wider block">
                        Net Disbursed Salary Payable:
                      </span>
                      <span className="text-xl sm:text-2xl font-extrabold text-emerald-900 font-mono">
                        ₹{netSalary.toLocaleString('en-IN')}
                      </span>
                      <p className="text-[11px] text-emerald-800 mt-0.5 italic">
                        Amount in Words: {amountWords}
                      </p>
                    </div>

                    <div className="text-right text-[11px] text-slate-500 font-mono">
                      <span>Formula: <strong>(Daily Rate × Payable Days) + Incentives - Deductions</strong></span>
                      <span className="block mt-0.5 text-slate-400">Computer Generated • HRMS Verification Verified</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Harix Tech Solutions HRMS • ISO 27001 Certified System
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedEmployeeForPayslip(null)}
                  className="px-5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-200 rounded-xl border border-slate-200 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
