import { randomUUID } from 'node:crypto';
import { query } from '../config/db.js';
import { canManageHRMSLeaves, isSuperAdmin } from '../../src/utils/accessControl.js';
import { getStore } from '../models/dbModel.js';
import { loadAttendanceRecords } from '../utils/attendanceRepository.js';

const VALID_LEAVE_TYPES = new Set(['Casual Leave', 'Sick Leave', 'Privilege Leave', 'Work From Home']);
const VALID_LEAVE_STATUSES = new Set(['Pending', 'Approved', 'Rejected']);
const formatDate = value => value instanceof Date ? value.toISOString().slice(0, 10) : String(value || '').slice(0, 10);
const parseJson = value => {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return []; }
};
const validDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
const indiaDate = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = type => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};
const mapLeaveRow = row => ({
  id: row.id,
  employeeId: row.employee_id,
  employeeName: row.current_employee_name || row.employee_name,
  department: row.current_department || row.department || '',
  leaveType: row.leave_type,
  startDate: formatDate(row.start_date),
  endDate: formatDate(row.end_date),
  fromDate: formatDate(row.start_date),
  toDate: formatDate(row.end_date),
  days: Number(row.days),
  reason: row.reason,
  status: row.status,
  appliedOn: formatDate(row.applied_on),
  reviewedBy: row.reviewed_by || null,
  reviewedAt: row.reviewed_at ? new Date(row.reviewed_at).toISOString() : null,
  reviewNote: row.review_note || ''
});
const leaveSelect = `SELECT lr.id, lr.employee_id, lr.employee_name, lr.department, lr.leave_type,
  DATE_FORMAT(lr.start_date, '%Y-%m-%d') AS start_date,
  DATE_FORMAT(lr.end_date, '%Y-%m-%d') AS end_date,
  lr.days, lr.reason, lr.status,
  DATE_FORMAT(lr.applied_on, '%Y-%m-%d') AS applied_on,
  lr.reviewed_by, lr.reviewed_at, lr.review_note,
  u.name AS current_employee_name, u.department AS current_department
  FROM leave_requests lr LEFT JOIN users u ON u.id = lr.employee_id`;

export const initializeLeaveRequests = async () => {
  const legacyRows = await query("SELECT data FROM app_state WHERE collection = 'leaves' LIMIT 1");
  if (!legacyRows.length) return;
  const legacy = parseJson(legacyRows[0].data);
  const oldRequests = Array.isArray(legacy) ? legacy : [];
  const migratedIds = new Set();
  const demoIds = new Set(['lv-1', 'lv-2']);

  for (const [index, item] of oldRequests.entries()) {
    if (!item || demoIds.has(String(item.id))) continue;
    const startDate = item.startDate || item.fromDate;
    const endDate = item.endDate || item.toDate || startDate;
    const status = VALID_LEAVE_STATUSES.has(item.status) ? item.status : 'Pending';
    if (!validDate(startDate) || !validDate(endDate) || endDate < startDate || !String(item.reason || '').trim()) continue;
    const employees = await query('SELECT id, name, department FROM users WHERE id = ? OR emp_code = ? LIMIT 1', [String(item.employeeId || ''), String(item.employeeId || '')]);
    if (!employees.length) continue;
    const employee = employees[0];
    const days = Math.floor((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000) + 1;
    const id = String(item.id || `lv-${randomUUID()}`);
    const result = await query(`INSERT IGNORE INTO leave_requests
      (id, employee_id, employee_name, department, leave_type, start_date, end_date, days, reason, status, applied_on)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      id, employee.id, employee.name, employee.department || null,
      VALID_LEAVE_TYPES.has(item.leaveType) ? item.leaveType : 'Casual Leave',
      startDate, endDate, days, String(item.reason).trim(), status,
      validDate(item.appliedOn) ? item.appliedOn : indiaDate()
    ]);
    const stored = result.affectedRows ? true : (await query('SELECT id FROM leave_requests WHERE id = ? LIMIT 1', [id])).length > 0;
    if (stored) migratedIds.add(item.id ? String(item.id) : `legacy-index-${index}`);
  }

  const unconverted = oldRequests.filter((item, index) => item && !demoIds.has(String(item.id)) && !migratedIds.has(item.id ? String(item.id) : `legacy-index-${index}`));
  if (unconverted.length) {
    await query("UPDATE app_state SET data = ? WHERE collection = 'leaves'", [JSON.stringify(unconverted)]);
  } else {
    await query("DELETE FROM app_state WHERE collection = 'leaves'");
  }
};

export const getEmployees = async (req, res) => {
  try {
    const store = getStore();
    return res.json({ success: true, data: store.users });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getAttendance = async (req, res) => {
  try {
    const records = await loadAttendanceRecords();
    const ownIds = [req.authUser?.id, req.authUser?.empCode, req.authUser?.employeeId].filter(Boolean).map(String);
    const data = isSuperAdmin(req.authUser)
      ? records
      : records.filter(record => ownIds.includes(String(record.employeeId || record.empCode || '')));
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getLeaves = async (req, res) => {
  try {
    const manager = canManageHRMSLeaves(req.authUser) && req.query?.scope !== 'mine';
    const rows = await query(
      `${leaveSelect} ${manager ? '' : 'WHERE lr.employee_id = ?'} ORDER BY lr.applied_on DESC, lr.created_at DESC`,
      manager ? [] : [req.authUser.id]
    );
    return res.json({ success: true, data: rows.map(mapLeaveRow) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createLeaveRequest = async (req, res) => {
  try {
    const body = req.body || {};
    const employeeId = String(canManageHRMSLeaves(req.authUser) ? (body.employeeId || req.authUser?.id || '') : (req.authUser?.id || '')).trim();
    const startDate = String(body.startDate || body.fromDate || '');
    const endDate = String(body.endDate || body.toDate || '');
    const leaveType = String(body.leaveType || '');
    const reason = String(body.reason || '').trim();
    if (!employeeId || !VALID_LEAVE_TYPES.has(leaveType) || !validDate(startDate) || !validDate(endDate) || endDate < startDate || !reason || reason.length > 5000) {
      return res.status(400).json({ success: false, message: 'Choose an employee, a valid leave type and date range, and enter a reason (up to 5,000 characters).' });
    }
    const employees = await query("SELECT id, name, department FROM users WHERE (id = ? OR emp_code = ?) AND status = 'Active' LIMIT 1", [employeeId, employeeId]);
    if (!employees.length) return res.status(404).json({ success: false, message: 'The selected active employee account was not found.' });
    const employee = employees[0];
    const days = Math.floor((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000) + 1;
    const overlapping = await query(`SELECT id FROM leave_requests
      WHERE employee_id = ? AND status IN ('Pending', 'Approved') AND start_date <= ? AND end_date >= ? LIMIT 1`, [employee.id, endDate, startDate]);
    if (overlapping.length) return res.status(409).json({ success: false, message: 'This employee already has a pending or approved request that overlaps those dates.' });
    const id = `lv-${randomUUID()}`;
    await query(`INSERT INTO leave_requests
      (id, employee_id, employee_name, department, leave_type, start_date, end_date, days, reason, status, applied_on)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`, [id, employee.id, employee.name, employee.department || null, leaveType, startDate, endDate, days, reason, indiaDate()]);
    const rows = await query(`${leaveSelect} WHERE lr.id = ? LIMIT 1`, [id]);
    return res.status(201).json({ success: true, data: mapLeaveRow(rows[0]) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateLeaveStatus = async (req, res) => {
  try {
    if (!canManageHRMSLeaves(req.authUser)) return res.status(403).json({ success: false, message: 'Only HR or an administrator can review leave requests.' });
    const { id } = req.params;
    const { status, reviewNote = '' } = req.body || {};
    if (!['Approved', 'Rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Status must be Approved or Rejected.' });
    if (String(reviewNote).length > 500) return res.status(400).json({ success: false, message: 'Review notes cannot exceed 500 characters.' });
    const result = await query(`UPDATE leave_requests SET status = ?, reviewed_by = ?, reviewed_at = UTC_TIMESTAMP(), review_note = ?
      WHERE id = ? AND status = 'Pending'`, [status, req.authUser.id, String(reviewNote).trim() || null, id]);
    if (!result.affectedRows) {
      const existing = await query('SELECT status FROM leave_requests WHERE id = ? LIMIT 1', [id]);
      if (!existing.length) return res.status(404).json({ success: false, message: 'Leave request not found.' });
      return res.status(409).json({ success: false, message: `This request is already ${String(existing[0].status).toLowerCase()}.` });
    }
    const rows = await query(`${leaveSelect} WHERE lr.id = ? LIMIT 1`, [id]);
    return res.json({ success: true, data: mapLeaveRow(rows[0]) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLeaveRequest = async (req, res) => {
  try {
    if (!canManageHRMSLeaves(req.authUser)) return res.status(403).json({ success: false, message: 'Only HR or an administrator can delete reviewed leave records.' });
    const result = await query("DELETE FROM leave_requests WHERE id = ? AND status IN ('Approved', 'Rejected')", [req.params.id]);
    if (!result.affectedRows) {
      const rows = await query('SELECT status FROM leave_requests WHERE id = ? LIMIT 1', [req.params.id]);
      if (!rows.length) return res.status(404).json({ success: false, message: 'Leave request not found.' });
      return res.status(409).json({ success: false, message: 'Pending leave requests cannot be deleted. Review the request first.' });
    }
    return res.json({ success: true, message: 'Leave record deleted.' });
  } catch (err) { return res.status(500).json({ success: false, message: err.message }); }
};
