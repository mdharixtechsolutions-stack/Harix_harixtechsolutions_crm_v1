import { createHmac, timingSafeEqual } from 'node:crypto';
import { canAccessScreen, isSuperAdmin } from '../../src/utils/accessControl.js';
import { query } from '../config/db.js';

const sign = (value) => createHmac('sha256', process.env.SESSION_SECRET || '').update(value).digest('base64url');

export const createSessionToken = (user) => {
  if (!process.env.SESSION_SECRET) throw new Error('SESSION_SECRET is not configured in backend/.env');
  const payload = Buffer.from(JSON.stringify({
    sub: user.id,
    role: user.role,
    permissions: user.permissions || [],
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12
  })).toString('base64url');
  return `${payload}.${sign(payload)}`;
};

export const authenticate = async (req, res, next) => {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token || !process.env.SESSION_SECRET) return res.status(401).json({ success: false, message: 'Please log in to continue.' });
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return res.status(401).json({ success: false, message: 'Invalid session. Please log in again.' });
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return res.status(401).json({ success: false, message: 'Invalid session. Please log in again.' });
  }
  try {
    const user = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!user.sub || !user.exp || user.exp <= Math.floor(Date.now() / 1000)) {
      return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
    }
    const rows = await query('SELECT id, emp_code, username, name, email, phone, role, department, designation, permissions, profile_data, status FROM users WHERE id = ? LIMIT 1', [user.sub]);
    const databaseUser = rows[0];
    if (!databaseUser || databaseUser.status !== 'Active') {
      return res.status(401).json({ success: false, message: 'Account is no longer active.' });
    }
    let permissions = databaseUser.permissions;
    if (typeof permissions === 'string') {
      try { permissions = JSON.parse(permissions); } catch { permissions = null; }
    }
    let profile = databaseUser.profile_data || {};
    if (typeof profile === 'string') {
      try { profile = JSON.parse(profile); } catch { profile = {}; }
    }
    req.authUser = {
      ...(profile && typeof profile === 'object' && !Array.isArray(profile) ? profile : {}),
      id: databaseUser.id,
      empCode: databaseUser.emp_code,
      employeeId: databaseUser.emp_code,
      username: databaseUser.username,
      name: databaseUser.name,
      email: databaseUser.email,
      phone: databaseUser.phone || '',
      role: databaseUser.role,
      department: databaseUser.department,
      designation: databaseUser.designation,
      // NULL means this user predates explicit permission assignments; let
      // canAccessScreen apply the user's role defaults in that case.
      permissions: Array.isArray(permissions) ? permissions : undefined
    };
    return next();
  } catch {
    return res.status(500).json({ success: false, message: 'Could not validate session against MySQL.' });
  }
};

export const requireScreen = (screenId) => (req, res, next) => {
  if (!canAccessScreen(req.authUser, screenId)) {
    return res.status(403).json({ success: false, message: 'Your account does not have access to this screen.' });
  }
  return next();
};

export const requireAnyScreen = (...screenIds) => (req, res, next) => {
  if (!screenIds.some(screenId => canAccessScreen(req.authUser, screenId))) {
    return res.status(403).json({ success: false, message: 'Your account does not have access to this screen.' });
  }
  return next();
};

export const requireSuperAdmin = (req, res, next) => {
  if (!isSuperAdmin(req.authUser)) {
    return res.status(403).json({ success: false, message: 'Only Super Admin can manage employee accounts.' });
  }
  return next();
};
