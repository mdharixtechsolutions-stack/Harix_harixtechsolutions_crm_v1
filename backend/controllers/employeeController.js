import { randomUUID } from 'node:crypto';
import { query } from '../config/db.js';
import { hashPassword } from '../utils/passwords.js';

const jsonValue = (value, fallback) => {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
};

const employeeFromRow = (row) => {
  const profile = jsonValue(row.profile_data, {});
  const permissions = jsonValue(row.permissions, null);
  const { password, passwordHash, ...safeProfile } = profile;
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
    permissions: Array.isArray(permissions) ? permissions : undefined,
    createdAt: row.created_at
  };
};

const cleanProfile = (body = {}) => {
  const { password, passwordHash, password_hash, ...profile } = body;
  return profile;
};

const validateEmployee = (data, creating = true) => {
  const name = String(data.name || '').trim();
  const email = String(data.email || '').trim();
  const phone = String(data.phone || '').trim();
  const empCode = String(data.empCode || data.staffId || '').trim();
  const username = String(data.username || '').trim();

  if (!name) return 'Full name is required.';
  if (name.length > 128) return 'Full name must be 128 characters or fewer.';
  if (!email) return 'Email address is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return 'Enter a valid email address.';
  if (email.length > 128) return 'Email address must be 128 characters or fewer.';
  if (!phone) return 'Phone number is required.';
  if (phone.length > 32) return 'Phone number must be 32 characters or fewer.';
  if (!empCode) return 'Staff ID is required.';
  if (empCode.length > 32) return 'Staff ID must be 32 characters or fewer.';
  if (creating && !username) return 'Username is required for a new employee login.';
  if (username.length > 64) return 'Username must be 64 characters or fewer.';
  if (creating && !String(data.password || '')) return 'Password is required for a new employee login.';
  if (data.password && String(data.password).length < 8) return 'Password must be at least 8 characters.';
  if (creating && (!Number.isFinite(Number(data.basicSalary ?? data.salary)) || Number(data.basicSalary ?? data.salary) <= 0)) return 'Monthly basic salary must be greater than zero.';
  for (const field of ['basicSalary', 'salary', 'incentives', 'deductions']) {
    if (data[field] !== undefined && (!Number.isFinite(Number(data[field])) || Number(data[field]) < 0)) return `${field} must be a valid non-negative amount.`;
  }
  return null;
};

export const getEmployees = async (_req, res) => {
  try {
    const rows = await query('SELECT * FROM users ORDER BY created_at DESC');
    return res.json({ success: true, data: rows.map(employeeFromRow) });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Could not load employees from MySQL.' });
  }
};

export const createEmployee = async (req, res) => {
  const body = req.body || {};
  const validationMessage = validateEmployee(body, true);
  if (validationMessage) return res.status(400).json({ success: false, message: validationMessage });

  const id = randomUUID();
  const empCode = String(body.empCode || body.staffId).trim();
  const profile = cleanProfile(body);
  const permissions = Array.isArray(body.permissions) ? [...new Set(body.permissions.map(String))] : [];
  const role = String(body.role || 'Tech').trim();
  const department = String(body.department || 'Engineering').trim();
  const designation = String(body.designation || 'Staff').trim();
  const status = ['Active', 'Inactive', 'Suspended'].includes(body.status) ? body.status : 'Active';

  try {
    await query(
      `INSERT INTO users (id, emp_code, username, password_hash, name, email, phone, role, department, designation, avatar_url, status, permissions, profile_data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, empCode, String(body.username).trim(), hashPassword(body.password), String(body.name).trim(), String(body.email).trim().toLowerCase(), body.phone || null, role, department, designation, body.avatar || null, status, JSON.stringify(permissions), JSON.stringify(profile)]
    );
    const rows = await query('SELECT * FROM users WHERE id = ?', [id]);
    return res.status(201).json({ success: true, data: employeeFromRow(rows[0]) });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Employee code, username or email is already registered.' });
    console.error('[Employees] MySQL create failed:', err.message);
    return res.status(500).json({ success: false, message: 'Employee could not be saved to MySQL.' });
  }
};

export const updateEmployee = async (req, res) => {
  const body = req.body || {};
  const validationMessage = validateEmployee(body, false);
  if (validationMessage) return res.status(400).json({ success: false, message: validationMessage });
  try {
    const rows = await query('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Employee not found.' });
    const current = rows[0];
    const profile = { ...jsonValue(current.profile_data, {}), ...cleanProfile(body) };
    const permissions = Array.isArray(body.permissions) ? [...new Set(body.permissions.map(String))] : jsonValue(current.permissions, []);
    const passwordHash = body.password ? hashPassword(body.password) : current.password_hash;
    const empCode = String(body.empCode || body.staffId || current.emp_code).trim();
    const role = String(body.role || current.role).trim();
    const status = ['Active', 'Inactive', 'Suspended'].includes(body.status) ? body.status : current.status;
    await query(
      `UPDATE users SET emp_code = ?, username = ?, password_hash = ?, name = ?, email = ?, phone = ?, role = ?, department = ?, designation = ?, avatar_url = ?, status = ?, permissions = ?, profile_data = ? WHERE id = ?`,
      [empCode, String(body.username || current.username).trim(), passwordHash, String(body.name || current.name).trim(), String(body.email || current.email).trim().toLowerCase(), body.phone ?? current.phone, role, String(body.department || current.department).trim(), String(body.designation || current.designation).trim(), body.avatar ?? current.avatar_url, status, JSON.stringify(permissions), JSON.stringify(profile), current.id]
    );
    const updated = await query('SELECT * FROM users WHERE id = ?', [current.id]);
    return res.json({ success: true, data: employeeFromRow(updated[0]) });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Employee code, username or email is already registered.' });
    console.error('[Employees] MySQL update failed:', err.message);
    return res.status(500).json({ success: false, message: 'Employee update could not be saved to MySQL.' });
  }
};

export const deleteEmployee = async (req, res) => {
  try {
    const result = await query('DELETE FROM users WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Employee not found.' });
    return res.json({ success: true, message: 'Employee deleted.' });
  } catch (err) {
    console.error('[Employees] MySQL delete failed:', err.message);
    return res.status(500).json({ success: false, message: 'Employee could not be deleted from MySQL.' });
  }
};
