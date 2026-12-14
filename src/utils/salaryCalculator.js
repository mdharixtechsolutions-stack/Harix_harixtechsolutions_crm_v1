/**
 * Automated Salary & Work Hours Computation Engine for Harix Tech Solutions HRMS
 * 
 * Formulas specified:
 * 1. Payable Days = 26 - Unpaid Days - (Half Days x 0.5) - Permission Hours / Shift Hours
 * 2. Daily Rate = Monthly Basic Salary / 26 working days
 * 3. Net Salary = (Daily Rate * Payable Days) + Incentives - Deductions
 * 
 * Working Hours & Session Tracking:
 * - Shift Window: 09:30 AM to 06:00 PM (8.5 Hours standard)
 * - Clock In after 09:30 AM marks a Late Mark
 * - Work Hours > 8.5 Hours logged as Overtime
 */

export const calculateEmployeePayroll = (
  employee, 
  attendanceRecords = [], 
  leaveRequests = [], 
  month = new Date().getMonth(), 
  year = new Date().getFullYear(),
  permissionRecords = []
) => {
  if (!employee) return null;

  const workingDaysPerMonth = 26;
  const standardHoursPerDay = Math.max(1, Number(employee.dailyWorkingHours || employee.workHoursPerDay) || 8.5);
  const basicSalary = Number(employee.basicSalary ?? employee.salary) || 0;
  const hra = Number(employee.hra ?? Math.round(basicSalary * 0.3));
  const allowances = Number(employee.allowances ?? Math.round(basicSalary * 0.15));
  const incentives = Number(employee.incentives) || 0;
  const deductions = Number(employee.deductions) || 0;

  const employeeIds = new Set([employee.id, employee.employeeId, employee.empCode].filter(Boolean).map(String));
  const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
  const matchesEmployee = item => employeeIds.has(String(item.employeeId || item.empCode || '')) || item.employeeName === employee.name;

  const monthlyAttendance = attendanceRecords.filter(a => matchesEmployee(a) && String(a.date || '').startsWith(monthStr));
  const isWorkingDate = value => new Date(`${String(value).slice(0, 10)}T00:00:00Z`).getUTCDay() !== 0;
  const countedAttendanceDates = new Set();
  monthlyAttendance.forEach(record => { if (record.date) countedAttendanceDates.add(String(record.date).slice(0, 10)); });
  const presentDays = monthlyAttendance.filter(a => ['Present', 'Late'].includes(a.status)).length;
  const halfDays = monthlyAttendance.filter(a => a.status === 'Half Day' || a.isHalfDay).length;
  const absentDates = new Set(monthlyAttendance.filter(a => a.status === 'Absent' && isWorkingDate(a.date)).map(a => String(a.date).slice(0, 10)));

  // Rejected leave dates are unpaid; deduplicate dates already recorded absent.
  const monthStart = `${monthStr}-01`;
  const monthEnd = `${year}-${String(month + 1).padStart(2, '0')}-${String(new Date(year, month + 1, 0).getDate()).padStart(2, '0')}`;
  const unapprovedLeaveDates = new Set();
  leaveRequests.filter(leave => matchesEmployee(leave) && ['Rejected', 'Unapproved'].includes(leave.status)).forEach(leave => {
    const start = String(leave.startDate || leave.fromDate || '').slice(0, 10);
    const end = String(leave.endDate || leave.toDate || start).slice(0, 10);
    if (!start || end < monthStart || start > monthEnd) return;
    const cursor = new Date(`${start < monthStart ? monthStart : start}T00:00:00Z`);
    const last = new Date(`${end > monthEnd ? monthEnd : end}T00:00:00Z`);
    while (cursor <= last) {
      const date = cursor.toISOString().slice(0, 10);
      if (!countedAttendanceDates.has(date) && isWorkingDate(date)) unapprovedLeaveDates.add(date);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  });
  const unapprovedLeaves = unapprovedLeaveDates.size + [...absentDates].filter(date => !unapprovedLeaveDates.has(date)).length;
  const approvedLeaves = leaveRequests.filter(l => matchesEmployee(l) && l.status === 'Approved' && String(l.startDate || l.fromDate || '').slice(0, 7) === monthStr)
    .reduce((sum, leave) => sum + (Number(leave.days) || 1), 0);

  const monthlyPermissions = permissionRecords.filter(record => matchesEmployee(record) && String(record.date || record.permissionDate || '').startsWith(monthStr));
  const permissionHours = monthlyPermissions.reduce((sum, record) => sum + Math.max(0, Number(record.hours) || 0), 0);
  const dailyRate = Number((basicSalary / workingDaysPerMonth).toFixed(2));
  const hourlyRate = Number((dailyRate / standardHoursPerDay).toFixed(2));
  const permissionDeduction = Math.round(permissionHours * hourlyRate);
  const unpaidDayEquivalent = unapprovedLeaves + halfDays * 0.5 + permissionHours / standardHoursPerDay;
  const payableDays = Math.max(0, Number((workingDaysPerMonth - unpaidDayEquivalent).toFixed(2)));
  const earnedBasic = Math.round(dailyRate * payableDays);
  const unpaidLeaveDeduction = Math.round(dailyRate * unapprovedLeaves);
  const halfDayDeduction = Math.round(dailyRate * halfDays * 0.5);
  const netSalary = Math.max(0, Math.round(earnedBasic + incentives - deductions));

  const todayParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const today = `${todayParts.find(part => part.type === 'year')?.value}-${todayParts.find(part => part.type === 'month')?.value}-${todayParts.find(part => part.type === 'day')?.value}`;
  const elapsedPermissions = monthlyPermissions.filter(record => String(record.date || record.permissionDate || '').slice(0, 10) <= today);
  const accruedPermissionHours = elapsedPermissions.reduce((sum, record) => sum + Math.max(0, Number(record.hours) || 0), 0);
  const accruedBaseDays = Math.max(0, presentDays + halfDays * 0.5 - accruedPermissionHours / standardHoursPerDay);
  const liveAccruedSalary = Math.max(0, Math.round(dailyRate * accruedBaseDays + incentives / workingDaysPerMonth * (presentDays + halfDays * 0.5) - deductions / workingDaysPerMonth * (presentDays + halfDays * 0.5) - accruedPermissionHours * hourlyRate));

  // Overtime and working hours analysis
  let totalHoursWorked = 0;
  let overtimeHours = 0;
  let lateMarks = 0;

  monthlyAttendance.forEach(record => {
    const hours = Number(record.workHours) || (record.status === 'Present' ? 8.5 : record.status === 'Half Day' ? 4.0 : 0);
    totalHoursWorked += hours;
    if (hours > 8.5) {
      overtimeHours += Number((hours - 8.5).toFixed(1));
    }
    // Check if clocked in after 09:30 AM
    if (record.isLate) {
      lateMarks += 1;
    } else if (record.clockIn && record.clockIn !== '--') {
      const match = record.clockIn.match(/(\d+):(\d+)\s*(AM|PM)/i);
      if (match) {
        let h = parseInt(match[1], 10);
        const m = parseInt(match[2], 10);
        const ampm = match[3].toUpperCase();
        if (ampm === 'PM' && h < 12) h += 12;
        if (ampm === 'AM' && h === 12) h = 0;
        if (h > 9 || (h === 9 && m > 30)) {
          lateMarks += 1;
        }
      }
    }
  });

  return {
    monthName: new Date(year, month).toLocaleString('en-IN', { month: 'long', year: 'numeric' }),
    month: month + 1,
    year,
    daysInMonth: workingDaysPerMonth,
    workingDaysPerMonth,
    standardHoursPerDay,
    basicSalary,
    hra,
    allowances,
    incentives,
    deductions,
    permissionHours: Number(permissionHours.toFixed(2)),
    hourlyRate,
    permissionDeduction,
    unpaidLeaveDeduction,
    halfDayDeduction,
    unapprovedLeaves,
    approvedLeaves,
    halfDays,
    payableDays,
    dailyRate,
    earnedBasic,
    netSalary,
    liveAccruedSalary: Math.max(0, liveAccruedSalary),
    totalHoursWorked: Number(totalHoursWorked.toFixed(1)),
    overtimeHours: Number(overtimeHours.toFixed(1)),
    lateMarks,
    presentDays,
    monthlyAttendanceCount: monthlyAttendance.length
  };
};

export const parseWorkingHours = (clockIn, clockOut) => {
  if (!clockIn || !clockOut || clockIn === '--' || clockOut === '--') {
    return { hours: 8.5, isOvertime: false, isLate: false };
  }

  const parseTime = (timeStr) => {
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return null;
    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const ampm = match[3].toUpperCase();
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  };

  const inMins = parseTime(clockIn);
  const outMins = parseTime(clockOut);

  if (inMins === null || outMins === null || outMins <= inMins) {
    return { hours: 8.5, isOvertime: false, isLate: false };
  }

  const durationHours = Number(((outMins - inMins) / 60).toFixed(1));
  const isLate = inMins > (9 * 60 + 30); // Clocked in after 9:30 AM
  const isOvertime = durationHours > 8.5;

  return {
    hours: durationHours,
    isOvertime,
    isLate,
    overtimeHours: isOvertime ? Number((durationHours - 8.5).toFixed(1)) : 0
  };
};
