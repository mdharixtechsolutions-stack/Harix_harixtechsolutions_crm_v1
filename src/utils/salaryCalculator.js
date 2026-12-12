/**
 * Automated Salary & Work Hours Computation Engine for Harix Tech Solutions HRMS
 * 
 * Formulas specified:
 * 1. Payable Days = Total Days - Unapproved Leaves - Half Days
 * 2. Daily Rate = Basic Salary / Total Days in Month
 * 3. Net Salary = (Daily Rate * Payable Days) + Incentives - Deductions
 * 
 * Working Hours & Session Tracking:
 * - Shift Window: 09:30 AM to 06:30 PM (8.5 Hours standard)
 * - Clock In after 09:30 AM marks a Late Mark
 * - Work Hours > 8.5 Hours logged as Overtime
 */

export const calculateEmployeePayroll = (
  employee, 
  attendanceRecords = [], 
  leaveRequests = [], 
  month = new Date().getMonth(), 
  year = new Date().getFullYear()
) => {
  if (!employee) return null;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const basicSalary = Number(employee.basicSalary || employee.salary || 50000);
  const hra = Number(employee.hra) || Math.round(basicSalary * 0.3);
  const allowances = Number(employee.allowances) || Math.round(basicSalary * 0.15);
  const incentives = Number(employee.incentives) || (employee.role === 'Sales' ? 15000 : 8000);
  const deductions = Number(employee.deductions) || Math.round(basicSalary * 0.05); // Standard PF & Statutory Deductions

  const empId = employee.id || employee.employeeId || employee.empCode;
  const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;

  // Filter attendance records for this employee in this month
  const monthlyAttendance = attendanceRecords.filter(a => 
    (a.employeeId === empId || a.employeeId === employee.empCode || a.employeeName === employee.name) && 
    (a.date && a.date.startsWith(monthStr))
  );

  // Present days & Half days count
  const presentDays = monthlyAttendance.filter(a => a.status === 'Present').length;
  const halfDays = monthlyAttendance.filter(a => a.status === 'Half Day').length;

  // Unapproved Leaves: Leaves that are Rejected or Unapproved
  const unapprovedLeaves = leaveRequests.filter(l => 
    (l.employeeId === empId || l.employeeName === employee.name) &&
    (l.status === 'Rejected' || l.status === 'Unapproved')
  ).reduce((sum, l) => sum + (Number(l.days) || 1), 0);

  // Approved Leaves count
  const approvedLeaves = leaveRequests.filter(l => 
    (l.employeeId === empId || l.employeeName === employee.name) &&
    l.status === 'Approved'
  ).reduce((sum, l) => sum + (Number(l.days) || 1), 0);

  // 1. Payable Days = Total Days - Unapproved Leaves - Half Days
  const rawPayableDays = daysInMonth - unapprovedLeaves - halfDays;
  const payableDays = Math.max(0, Math.min(daysInMonth, Number(rawPayableDays.toFixed(1))));

  // 2. Daily Rate = Basic Salary / Total Days in Month
  const dailyRate = Number((basicSalary / daysInMonth).toFixed(2));

  // 3. Net Salary = (Daily Rate * Payable Days) + Incentives - Deductions
  const earnedBasic = Math.round(dailyRate * payableDays);
  const netSalary = Math.round((dailyRate * payableDays) + incentives - deductions);

  // Live real-time accrued salary up to today
  const accruedDays = presentDays + (halfDays * 0.5);
  const liveAccruedSalary = Math.round((dailyRate * accruedDays) + ((incentives / daysInMonth) * presentDays) - ((deductions / daysInMonth) * presentDays));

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
    daysInMonth,
    basicSalary,
    hra,
    allowances,
    incentives,
    deductions,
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
