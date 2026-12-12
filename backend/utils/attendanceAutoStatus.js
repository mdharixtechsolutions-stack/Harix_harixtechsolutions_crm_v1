import { query } from '../config/db.js';
import { findAttendanceRecord, persistAttendanceRecord } from './attendanceRepository.js';

const getIndiaClock = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(date);
  const part = type => parts.find(item => item.type === type)?.value || '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    minutes: Number(part('hour')) * 60 + Number(part('minute'))
  };
};

const approvedLeaveFor = (leaves, employee, date) => leaves.some(leave => {
  if (leave.status !== 'Approved') return false;
  const employeeIds = [employee.id, employee.emp_code, employee.empCode].filter(Boolean).map(String);
  if (!employeeIds.includes(String(leave.employee_id || leave.employeeId || leave.empCode || ''))) return false;
  const dateString = value => value instanceof Date ? value.toISOString().slice(0, 10) : String(value || '').slice(0, 10);
  const start = dateString(leave.start_date || leave.startDate || leave.fromDate);
  const end = dateString(leave.end_date || leave.endDate || leave.toDate || start);
  return Boolean(start && end && start <= date && date <= end);
});

export const syncDailyAttendanceStatuses = async () => {
  const now = new Date();
  const { date, minutes } = getIndiaClock(now);
  if (minutes < 18 * 60) return;

  const [employees, approvedLeaves] = await Promise.all([
    query("SELECT id, emp_code, name FROM users WHERE status = 'Active'"),
    query("SELECT employee_id, start_date, end_date, status FROM leave_requests WHERE status = 'Approved' AND start_date <= ? AND end_date >= ?", [date, date])
  ]);

  for (const employee of employees) {
    const existing = await findAttendanceRecord([employee.id, employee.emp_code], date);
    const isApprovedLeave = approvedLeaveFor(approvedLeaves, employee, date);
    if (existing) {
      if (isApprovedLeave && existing.status === 'Absent' && (!existing.clockIn || existing.clockIn === '--')) {
        await persistAttendanceRecord({ ...existing, status: 'On Leave' });
      }
      continue;
    }

    const status = isApprovedLeave ? 'On Leave' : 'Absent';
    const markedAt = new Date().toISOString();
    const record = {
      id: `att-${employee.id}-${date}`,
      employeeId: employee.id,
      employeeName: employee.name || 'Staff Member',
      date,
      clockIn: '--',
      clockInAt: '',
      clockOut: '--',
      clockOutAt: '',
      workHours: 0,
      workMinutes: 0,
      status,
      isLate: false,
      isAutoMarked: true,
      autoMarkedAt: markedAt,
      verifiedAt: markedAt
    };
    try {
      await persistAttendanceRecord(record);
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') {
        console.error(`[Attendance] Could not auto-mark ${employee.emp_code} for ${date}:`, error.message);
      }
    }
  }
};

export const startAttendanceAutoStatusJob = () => {
  const runSafely = () => syncDailyAttendanceStatuses().catch(error => {
    console.error('[Attendance] Automatic end-of-day status update failed:', error.message);
  });
  runSafely();
  const timer = setInterval(runSafely, 60 * 1000);
  timer.unref?.();
  return () => clearInterval(timer);
};
