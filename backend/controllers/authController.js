import { query } from '../config/db.js';
import { getStore } from '../models/dbModel.js';
import { ACCESS_SCREENS } from '../../src/utils/accessControl.js';
import { createSessionToken } from '../middleware/auth.js';
import { hashPassword, verifyPassword } from '../utils/passwords.js';
import { findAttendanceRecord, persistAttendanceRecord } from '../utils/attendanceRepository.js';

const parseJson = (value, fallback) => {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
};
const MAX_PUNCH_GPS_ACCURACY_METERS = 55000;

const indiaDate = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const part = type => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

const publicUser = (row) => {
  const profile = parseJson(row.profile_data, {});
  const permissions = parseJson(row.permissions, null);
  const { password, passwordHash, password_hash, ...safeProfile } = profile;
  return {
    ...safeProfile,
    id: row.id,
    empCode: row.emp_code,
    employeeId: row.emp_code,
    username: row.username,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    department: row.department,
    designation: row.designation,
    avatar: row.avatar_url || safeProfile.avatar || '',
    status: row.status,
    permissions: Array.isArray(permissions) ? permissions : undefined
  };
};

export const initializeUsersDatabase = async () => {
  await query(`CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    emp_code VARCHAR(32) NOT NULL UNIQUE,
    username VARCHAR(64) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(128) NOT NULL,
    email VARCHAR(128) NOT NULL UNIQUE,
    phone VARCHAR(32) DEFAULT NULL,
    role VARCHAR(64) NOT NULL DEFAULT 'Developer',
    department VARCHAR(64) NOT NULL DEFAULT 'Engineering',
    designation VARCHAR(128) NOT NULL DEFAULT 'Staff',
    avatar_url TEXT DEFAULT NULL,
    status ENUM('Active', 'Inactive', 'Suspended') NOT NULL DEFAULT 'Active',
    permissions JSON DEFAULT NULL,
    profile_data JSON DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_role (role),
    INDEX idx_users_department (department)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  const columns = await query('SHOW COLUMNS FROM users');
  const columnNames = new Set(columns.map(column => column.Field));
  if (!columnNames.has('permissions')) await query('ALTER TABLE users ADD COLUMN permissions JSON DEFAULT NULL');
  if (!columnNames.has('profile_data')) await query('ALTER TABLE users ADD COLUMN profile_data JSON DEFAULT NULL');
  const roleColumn = columns.find(column => column.Field === 'role');
  if (roleColumn && !String(roleColumn.Type).toLowerCase().startsWith('varchar')) {
    await query("ALTER TABLE users MODIFY role VARCHAR(64) NOT NULL DEFAULT 'Developer'");
  }

  const adminUsername = String(process.env.BOOTSTRAP_ADMIN_USERNAME || '').trim();
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';
  if (!adminUsername || !adminPassword) throw new Error('BOOTSTRAP_ADMIN_USERNAME and BOOTSTRAP_ADMIN_PASSWORD must be configured in backend/.env');
  const existing = await query('SELECT id FROM users WHERE username = ? LIMIT 1', [adminUsername]);
  if (!existing.length) {
    const id = 'emp-superadmin';
    const admin = {
      id,
      empCode: 'HTS-ADMIN',
      username: adminUsername,
      name: process.env.BOOTSTRAP_ADMIN_NAME || 'Harix Super Admin',
      email: process.env.BOOTSTRAP_ADMIN_EMAIL || 'admin@harixtech.local',
      role: 'Superadmin (MD)',
      department: 'Management',
      designation: 'Managing Director',
      permissions: ACCESS_SCREENS.map(screen => screen.id),
      status: 'Active'
    };
    const { permissions, ...profile } = admin;
    await query(
      `INSERT INTO users (id, emp_code, username, password_hash, name, email, role, department, designation, status, permissions, profile_data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)`,
      [id, admin.empCode, adminUsername, hashPassword(adminPassword), admin.name, admin.email, admin.role, admin.department, admin.designation, JSON.stringify(permissions), JSON.stringify(profile)]
    );
    console.log(`[Auth] Created initial Super Admin account '${adminUsername}' in MySQL.`);
  }
};

export const loginUser = async (req, res) => {
  try {
    const normalized = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!normalized || !password) return res.status(400).json({ success: false, message: 'Username and password are required.' });
    const rows = await query(
      `SELECT * FROM users
       WHERE LOWER(username) = ? OR LOWER(email) = ? OR LOWER(emp_code) = ?
       ORDER BY CASE WHEN LOWER(username) = ? THEN 0 WHEN LOWER(email) = ? THEN 1 ELSE 2 END
       LIMIT 1`,
      [normalized, normalized, normalized, normalized, normalized]
    );
    const row = rows[0];
    if (!row || row.status !== 'Active' || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }
    const user = publicUser(row);
    const token = createSessionToken(user);
    const today = indiaDate();
    const attendanceRecord = await findAttendanceRecord([user.id, user.empCode], today);
    const sessions = getAttendanceSessions(attendanceRecord);
    const hasPunchedToday = Boolean(sessions.length && !sessions[sessions.length - 1].clockOutAt && !sessions[sessions.length - 1].clockOut);
    return res.json({ success: true, user, hasPunchedToday, hasActivePunch: hasPunchedToday, hasAttendanceToday: Boolean(attendanceRecord), token });
  } catch (err) {
    console.error('[Auth] MySQL login failed:', err.message);
    return res.status(500).json({ success: false, message: 'Login service is unavailable. Check the MySQL connection.' });
  }
};

export const getSession = async (req, res) => {
  try {
    const rows = await query('SELECT * FROM users WHERE id = ? LIMIT 1', [req.authUser.id]);
    if (!rows[0] || rows[0].status !== 'Active') return res.status(401).json({ success: false, message: 'Account is no longer active.' });
    const user = publicUser(rows[0]);
    const attendanceRecord = await findAttendanceRecord([user.id, user.empCode], indiaDate());
    const sessions = getAttendanceSessions(attendanceRecord);
    const hasPunchedToday = Boolean(sessions.length && !sessions[sessions.length - 1].clockOutAt && !sessions[sessions.length - 1].clockOut);
    return res.json({ success: true, user, hasPunchedToday, hasActivePunch: hasPunchedToday, hasAttendanceToday: Boolean(attendanceRecord), token: createSessionToken(user) });
  } catch {
    return res.status(500).json({ success: false, message: 'Could not verify the session.' });
  }
};

export const checkPunchStatus = async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = date || indiaDate();
    const punchRecord = await findAttendanceRecord([req.authUser?.id, req.authUser?.empCode], targetDate);
    const sessions = getAttendanceSessions(punchRecord);
    const hasActivePunch = Boolean(sessions.length && !sessions[sessions.length - 1].clockOutAt && !sessions[sessions.length - 1].clockOut);
    return res.json({
      success: true,
      hasPunched: hasActivePunch,
      hasActivePunch,
      hasAttendanceToday: Boolean(punchRecord),
      record: punchRecord || null
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const recordAttendancePunch = async (req, res) => {
  try {
    const punchPayload = req.body || {};
    const authenticatedIds = [req.authUser?.id, req.authUser?.empCode].filter(Boolean).map(String);
    if (!authenticatedIds.includes(String(punchPayload.employeeId || ''))) {
      return res.status(403).json({ success: false, message: 'You can only record attendance for your own employee account.' });
    }
    if (punchPayload.latitude == null || punchPayload.longitude == null || !Number.isFinite(Number(punchPayload.latitude)) || !Number.isFinite(Number(punchPayload.longitude)) || Number(punchPayload.latitude) < -90 || Number(punchPayload.latitude) > 90 || Number(punchPayload.longitude) < -180 || Number(punchPayload.longitude) > 180 || !Number.isFinite(Number(punchPayload.locationAccuracy)) || Number(punchPayload.locationAccuracy) > MAX_PUNCH_GPS_ACCURACY_METERS) {
      return res.status(400).json({ success: false, message: `A valid live GPS fix with accuracy within ${MAX_PUNCH_GPS_ACCURACY_METERS} meters is required.` });
    }
    const targetDate = indiaDate();
    if (punchPayload.date && punchPayload.date !== targetDate) {
      return res.status(400).json({ success: false, message: 'Punch-in date must match the current work date.' });
    }
    const existing = await findAttendanceRecord(authenticatedIds, targetDate);
    if (existing && ['Absent', 'On Leave'].includes(existing.status)) {
      return res.status(409).json({ success: false, message: 'Attendance is finalized as absent or on leave for today.', record: existing });
    }
    const previousSessions = getAttendanceSessions(existing);
    const previousSession = previousSessions[previousSessions.length - 1];
    if (previousSession && !previousSession.clockOutAt && !previousSession.clockOut) {
      return res.status(409).json({ success: false, message: 'You are already punched in. Punch out before starting another session.', record: existing });
    }
    const now = new Date();
    const nowParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(now);
    const currentMinutes = Number(nowParts.find(part => part.type === 'hour')?.value || 0) * 60 + Number(nowParts.find(part => part.type === 'minute')?.value || 0);
    if (currentMinutes >= 18 * 60) {
      return res.status(400).json({ success: false, message: 'Punch-in closes at 6:00 PM. Attendance is marked Absent or On Leave after that time.' });
    }
    const isLate = currentMinutes >= 10 * 60 + 30 && currentMinutes < 13 * 60;
    const session = {
      clockIn: now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }),
      clockInAt: now.toISOString(), clockOut: '', clockOutAt: '', workHours: 0, workMinutes: 0,
      selfieUrl: punchPayload.selfieUrl || '', selfieSource: punchPayload.selfieSource || '',
      latitude: punchPayload.latitude, longitude: punchPayload.longitude,
      locationAddress: punchPayload.locationAddress || '', locationAccuracy: punchPayload.locationAccuracy ?? null
    };
    const record = {
      ...(existing || {}), ...punchPayload,
      id: `att-${req.authUser.id}-${targetDate}`,
      employeeId: String(req.authUser.id),
      employeeName: req.authUser.name || punchPayload.employeeName || 'Staff Member',
      date: targetDate,
      sessions: [...previousSessions, session],
      clockIn: existing?.clockIn || session.clockIn,
      clockInAt: existing?.clockInAt || session.clockInAt,
      clockOut: '', clockOutAt: '',
      workHours: Number(existing?.workHours || 0), workMinutes: Number(existing?.workMinutes || 0),
      status: existing?.status && ['Present', 'Late', 'Half Day'].includes(existing.status)
        ? (existing.baseStatus || (existing.status === 'Half Day' ? (existing.isLate ? 'Late' : 'Present') : existing.status))
        : currentMinutes >= 13 * 60 ? 'Half Day' : isLate ? 'Late' : 'Present',
      baseStatus: existing?.baseStatus || (existing ? (existing.isLate ? 'Late' : 'Present') : currentMinutes >= 13 * 60 ? 'Half Day' : isLate ? 'Late' : 'Present'),
      isLate: existing?.isLate ?? isLate,
      selfieUrl: session.selfieUrl, selfieSource: session.selfieSource,
      latitude: session.latitude, longitude: session.longitude,
      locationAddress: session.locationAddress, locationAccuracy: session.locationAccuracy,
      verifiedAt: now.toISOString()
    };
    await persistAttendanceRecord(record, { insertOnly: !existing });
    const store = getStore();
    store.attendance = [record, ...store.attendance.filter(a => !(authenticatedIds.includes(String(a.employeeId)) && a.date === targetDate))];
    return res.json({ success: true, message: 'Attendance recorded successfully', record });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Attendance is already recorded for this employee today.' });
    }
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const recordAttendancePunchOut = async (req, res) => {
  try {
    const employeeIds = [req.authUser?.id, req.authUser?.empCode].filter(Boolean).map(String);
    if (!employeeIds.includes(String(req.body?.employeeId || ''))) {
      return res.status(403).json({ success: false, message: 'You can only punch out your own employee account.' });
    }
    const date = indiaDate();
    const record = await findAttendanceRecord(employeeIds, date);
    if (!record?.clockIn || record.clockIn === '--' || !['Present', 'Late', 'Half Day'].includes(record.status)) {
      return res.status(409).json({ success: false, message: 'No active punch-in was found for today.' });
    }
    const now = new Date();
    const sessions = getAttendanceSessions(record);
    const activeIndex = sessions.length - 1;
    const activeSession = sessions[activeIndex];
    if (!activeSession || activeSession.clockOutAt || activeSession.clockOut) {
      return res.status(409).json({ success: false, message: 'There is no open punch-in session to end.', record });
    }
    let clockInAt = activeSession.clockInAt ? new Date(activeSession.clockInAt) : null;
    if (!clockInAt || !Number.isFinite(clockInAt.getTime())) {
      const match = String(activeSession.clockIn || record.clockIn).match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
      if (match) {
        let hour = Number(match[1]);
        if (match[3].toUpperCase() === 'PM' && hour < 12) hour += 12;
        if (match[3].toUpperCase() === 'AM' && hour === 12) hour = 0;
        clockInAt = new Date(`${date}T${String(hour).padStart(2, '0')}:${match[2]}:00+05:30`);
      }
    }
    if (!clockInAt || !Number.isFinite(clockInAt.getTime())) {
      return res.status(400).json({ success: false, message: 'Could not calculate work hours because the saved punch-in time is invalid.' });
    }

    const sessionMinutes = Math.max(0, Math.round((now - clockInAt) / 60000));
    const updatedSessions = sessions.map((session, index) => index === activeIndex ? {
      ...session,
      clockOut: now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }),
      clockOutAt: now.toISOString(), workMinutes: sessionMinutes,
      workHours: Number((sessionMinutes / 60).toFixed(2))
    } : session);
    const totalMinutes = updatedSessions.reduce((total, session) => total + Number(session.workMinutes || Math.round(Number(session.workHours || 0) * 60)), 0);
    const workHours = Number((totalMinutes / 60).toFixed(2));
    const overtimeHours = Math.max(0, Number((workHours - 8.5).toFixed(2)));
    const updatedRecord = {
      ...record,
      sessions: updatedSessions,
      clockOut: now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }),
      clockOutAt: now.toISOString(),
      workHours,
      workMinutes: Math.round(workHours * 60),
      status: workHours < 4 || record.baseStatus === 'Half Day' ? 'Half Day' : (record.baseStatus || record.status),
      isHalfDay: workHours < 4 || record.baseStatus === 'Half Day',
      isOvertime: overtimeHours > 0,
      overtimeHours,
      verifiedAt: now.toISOString()
    };
    await persistAttendanceRecord(updatedRecord);
    const store = getStore();
    store.attendance = [updatedRecord, ...store.attendance.filter(item => !(employeeIds.includes(String(item.employeeId)) && item.date === date))];
    return res.json({ success: true, message: 'Punch-out and work hours saved.', record: updatedRecord });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

function getAttendanceSessions(record) {
  if (Array.isArray(record?.sessions) && record.sessions.length) return record.sessions;
  if (!record?.clockIn || record.clockIn === '--') return [];
  return [{
    clockIn: record.clockIn, clockInAt: record.clockInAt || '',
    clockOut: record.clockOut || '', clockOutAt: record.clockOutAt || '',
    workHours: Number(record.workHours || 0), workMinutes: Number(record.workMinutes || Math.round(Number(record.workHours || 0) * 60)),
    selfieUrl: record.selfieUrl || '', selfieSource: record.selfieSource || '',
    latitude: record.latitude, longitude: record.longitude,
    locationAddress: record.locationAddress || '', locationAccuracy: record.locationAccuracy ?? null
  }];
}
