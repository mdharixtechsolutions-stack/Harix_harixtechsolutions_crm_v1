import { query } from '../config/db.js';

const parseData = value => {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return null; }
};

export const persistAttendanceRecord = async (record = {}, { insertOnly = false } = {}) => {
  const employeeId = String(record.employeeId || record.empCode || '').trim();
  const workDate = String(record.date || '').slice(0, 10);
  if (!employeeId || !/^\d{4}-\d{2}-\d{2}$/.test(workDate)) return;
  const safeRecord = { ...record, employeeId, date: workDate };
  const numeric = value => value === null || value === undefined || value === ''
    ? null
    : Number.isFinite(Number(value)) ? Number(value) : null;
  const hours = numeric(safeRecord.workHours) ?? 0;
  const insertSql = `INSERT INTO attendance_records
      (id, employee_id, employee_name, work_date, status, clock_in, clock_out, work_hours, latitude, longitude, location_accuracy, location_address, is_late, record_data)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  const duplicateUpdate = `
     ON DUPLICATE KEY UPDATE
      id = VALUES(id), employee_name = VALUES(employee_name), status = VALUES(status),
      clock_in = VALUES(clock_in), clock_out = VALUES(clock_out), work_hours = VALUES(work_hours),
      latitude = VALUES(latitude), longitude = VALUES(longitude), location_accuracy = VALUES(location_accuracy),
      location_address = VALUES(location_address), is_late = VALUES(is_late),
      record_data = VALUES(record_data)`;
  await query(
    insertOnly ? insertSql : `${insertSql}${duplicateUpdate}`,
    [String(safeRecord.id || `att-${employeeId}-${workDate}`), employeeId,
      String(safeRecord.employeeName || 'Staff Member').slice(0, 128), workDate,
      String(safeRecord.status || 'Present').slice(0, 32), safeRecord.clockIn || null,
      safeRecord.clockOut || null, hours, numeric(safeRecord.latitude), numeric(safeRecord.longitude),
      numeric(safeRecord.locationAccuracy), safeRecord.locationAddress || null, safeRecord.isLate ? 1 : 0,
      JSON.stringify(safeRecord)]
  );
};

export const loadAttendanceRecords = async () => {
  const rows = await query('SELECT record_data FROM attendance_records ORDER BY work_date DESC, created_at DESC');
  return rows.map(row => parseData(row.record_data)).filter(Boolean);
};

export const findAttendanceRecord = async (employeeIds, workDate) => {
  const ids = [...new Set((employeeIds || []).filter(Boolean).map(String))];
  if (!ids.length || !/^\d{4}-\d{2}-\d{2}$/.test(String(workDate || ''))) return null;
  const placeholders = ids.map(() => '?').join(', ');
  const rows = await query(
    `SELECT record_data FROM attendance_records WHERE employee_id IN (${placeholders}) AND work_date = ? LIMIT 1`,
    [...ids, workDate]
  );
  return rows.length ? parseData(rows[0].record_data) : null;
};
