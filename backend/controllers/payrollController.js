import { randomUUID } from 'node:crypto';
import { query } from '../config/db.js';
import { canManageHRMSLeaves, isSuperAdmin } from '../../src/utils/accessControl.js';

const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))
  && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const parseJson = value => {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return {}; }
};

export const getPayrollData = async (req, res) => {
  try {
    const month = Number(req.query.month);
    const year = Number(req.query.year);
    if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) {
      return res.status(400).json({ success: false, message: 'Choose a valid payroll month and year.' });
    }
    const ownOnly = !isSuperAdmin(req.authUser) && !canManageHRMSLeaves(req.authUser);
    const idClause = ownOnly ? 'AND employee_id = ?' : '';
    const params = ownOnly ? [year, month, req.authUser.id, year, month, req.authUser.id] : [year, month, year, month];
    const rows = await query(`
      SELECT 'permission' AS kind, id, employee_id, DATE_FORMAT(permission_date, '%Y-%m-%d') AS record_date,
        hours, reason, NULL AS calculation_data, NULL AS net_salary, NULL AS saved_at
      FROM hrms_permission_logs WHERE YEAR(permission_date) = ? AND MONTH(permission_date) = ? ${idClause}
      UNION ALL
      SELECT 'run' AS kind, id, employee_id, NULL AS record_date,
        permission_hours AS hours, NULL AS reason, calculation_data, net_salary,
        DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') AS saved_at
      FROM hrms_payroll_runs WHERE payroll_year = ? AND payroll_month = ? ${idClause}
      ORDER BY kind, record_date`, params);
    const permissions = rows.filter(row => row.kind === 'permission').map(row => ({
      id: row.id, employeeId: row.employee_id, date: row.record_date,
      hours: Number(row.hours), reason: row.reason || ''
    }));
    const runs = rows.filter(row => row.kind === 'run').map(row => ({
      id: row.id, employeeId: row.employee_id, permissionHours: Number(row.hours),
      netSalary: Number(row.net_salary), savedAt: row.saved_at, payroll: parseJson(row.calculation_data)
    }));
    return res.json({ success: true, data: { permissions, runs } });
  } catch (error) {
    console.error('[Payroll] Could not load payroll data:', error.message);
    return res.status(500).json({ success: false, message: 'Could not load payroll data from MySQL.' });
  }
};

export const addPayrollPermission = async (req, res) => {
  try {
    if (!isSuperAdmin(req.authUser) && !canManageHRMSLeaves(req.authUser)) {
      return res.status(403).json({ success: false, message: 'Only HR or an administrator can record approved salary permissions.' });
    }
    const employeeId = String(req.body?.employeeId || '').trim();
    const date = String(req.body?.date || '');
    const month = Number(req.body?.month);
    const year = Number(req.body?.year);
    const hours = Number(req.body?.hours);
    const reason = String(req.body?.reason || '').trim();
    const period = `${year}-${String(month).padStart(2, '0')}`;
    if (!employeeId || !validDate(date) || !Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || !date.startsWith(period) || !Number.isFinite(hours) || hours < 0.5 || hours > 2 || Math.round(hours * 2) !== hours * 2 || !reason || reason.length > 500) {
      return res.status(400).json({ success: false, message: 'Choose a staff member, date, 0.5–2 permission hours, and a reason.' });
    }
    const indiaParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const today = `${indiaParts.find(part => part.type === 'year')?.value}-${indiaParts.find(part => part.type === 'month')?.value}-${indiaParts.find(part => part.type === 'day')?.value}`;
    if (date > today) return res.status(400).json({ success: false, message: 'Permission date cannot be in the future.' });
    const employees = await query("SELECT id FROM users WHERE id = ? AND status = 'Active' LIMIT 1", [employeeId]);
    if (!employees.length) return res.status(404).json({ success: false, message: 'Active staff member not found.' });
    const id = `perm-${randomUUID()}`;
    await query(`INSERT INTO hrms_permission_logs (id, employee_id, permission_date, hours, reason, recorded_by)
      VALUES (?, ?, ?, ?, ?, ?)`, [id, employeeId, date, hours, reason, req.authUser.id]);
    return res.status(201).json({ success: true, data: { id, employeeId, date, hours, reason } });
  } catch (error) {
    console.error('[Payroll] Permission save failed:', error.message);
    return res.status(500).json({ success: false, message: 'Could not save the permission to MySQL.' });
  }
};

export const savePayrollRuns = async (req, res) => {
  try {
    if (!isSuperAdmin(req.authUser) && !canManageHRMSLeaves(req.authUser)) {
      return res.status(403).json({ success: false, message: 'Only HR or an administrator can save monthly payroll.' });
    }
    const { month, year, rows } = req.body || {};
    if (!Number.isInteger(Number(month)) || Number(month) < 1 || Number(month) > 12 || !Number.isInteger(Number(year)) || Number(year) < 2000 || Number(year) > 2100 || !Array.isArray(rows) || !rows.length) {
      return res.status(400).json({ success: false, message: 'A valid payroll period and staff calculations are required.' });
    }
    for (const item of rows) {
      const employeeId = String(item?.employeeId || '').trim();
      const payroll = item?.payroll;
      if (!employeeId || !payroll || !Number.isFinite(Number(payroll.basicSalary)) || Number(payroll.basicSalary) < 0 || !Number.isFinite(Number(payroll.netSalary)) || Number(payroll.netSalary) < 0 || !Number.isFinite(Number(payroll.payableDays)) || Number(payroll.payableDays) < 0 || Number(payroll.payableDays) > 26) {
        return res.status(400).json({ success: false, message: 'A payroll row contains invalid salary data.' });
      }
      const id = `pay-${randomUUID()}`;
      await query(`INSERT INTO hrms_payroll_runs
        (id, employee_id, payroll_month, payroll_year, basic_salary, payable_days, permission_hours,
         permission_deduction, net_salary, calculation_data, saved_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE basic_salary = VALUES(basic_salary), payable_days = VALUES(payable_days),
          permission_hours = VALUES(permission_hours), permission_deduction = VALUES(permission_deduction),
          net_salary = VALUES(net_salary), calculation_data = VALUES(calculation_data), saved_by = VALUES(saved_by)`, [
        id, employeeId, Number(month), Number(year), Number(payroll.basicSalary), Number(payroll.payableDays) || 0,
        Number(payroll.permissionHours) || 0, Number(payroll.permissionDeduction) || 0,
        Number(payroll.netSalary), JSON.stringify(payroll), req.authUser.id
      ]);
    }
    return res.json({ success: true, message: `Payroll for ${rows.length} staff member(s) saved to MySQL.` });
  } catch (error) {
    console.error('[Payroll] Payroll save failed:', error.message);
    return res.status(500).json({ success: false, message: 'Could not save the monthly payroll to MySQL.' });
  }
};
