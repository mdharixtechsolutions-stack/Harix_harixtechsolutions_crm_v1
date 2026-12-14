import { canAccessScreen, isSuperAdmin } from '../../src/utils/accessControl.js';
import db, { query } from '../config/db.js';
import { loadAttendanceRecords, persistAttendanceRecord } from '../utils/attendanceRepository.js';

const collectionScreens = {
  customers: 'client',
  ledgers: 'accounts',
  vouchers: 'accounts',
  attendance: 'hrms-attendance',
  settings: 'settings',
  quotations: 'accounts',
  invoices: 'accounts',
  // Customer lookup can create receipts, while the Accounts screen also manages them.
  receipts: ['accounts', 'client'],
  followUps: 'crm',
  leadSources: 'master',
  industries: 'master',
  departments: 'master'
};
const demoCustomerRecordIds = new Set(['cus-101', 'cus-102', 'cus-103', 'cus-104']);
const demoCustomerReferences = new Set([
  ...demoCustomerRecordIds,
  'cli-1001', 'cli-1002', 'cli-1003', 'cli-1004',
  'paramount textile mills', 'citycare poly clinics',
  'moorthy sweets & bakery chain', 'bluesky logistics pvt ltd'
]);
const belongsToDemoCustomer = record => [record?.customerId, record?.customerRecordId, record?.companyName]
  .some(value => demoCustomerReferences.has(String(value || '').trim().toLowerCase()));
const demoPendingRecordIds = {
  invoices: new Set(['inv-101', 'inv-102', 'inv-103']),
  followUps: new Set(['fup-1', 'fup-2'])
};

const parseData = value => {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return null; }
};

const removeCustomersWithoutSourceEnquiry = async customers => {
  if (!Array.isArray(customers)) return customers;
  const rows = await query('SELECT enquiry_no FROM enquiries');
  const enquiryNumbers = new Set(rows.map(row => String(row.enquiry_no || '').trim().toLowerCase()).filter(Boolean));
  return customers.filter(customer => {
    if (demoCustomerRecordIds.has(String(customer?.id || '').toLowerCase())) return false;
    const sourceEnquiry = String(customer?.convertedFromEnquiry || '').trim().toLowerCase();
    return !sourceEnquiry || enquiryNumbers.has(sourceEnquiry);
  });
};

const ownAttendanceIds = user => [user?.id, user?.empCode, user?.employeeId].filter(Boolean).map(String);
const canSeeAttendanceRecord = (user, record) => isSuperAdmin(user)
  || ownAttendanceIds(user).includes(String(record?.employeeId || record?.empCode || ''));
const canAccessCollection = (user, collection) => {
  const screens = collectionScreens[collection];
  return (Array.isArray(screens) ? screens : [screens]).some(screen => screen && canAccessScreen(user, screen));
};

export const getAppData = async (req, res) => {
  try {
    const rows = await query('SELECT collection, data FROM app_state');
    const data = {};
    for (const row of rows) {
      if (canAccessCollection(req.authUser, row.collection)) data[row.collection] = parseData(row.data);
    }
    // Treat MySQL as the source of truth. Explicit empty collections prevent
    // stale browser demo/cache values from appearing as live pending work.
    if (canAccessCollection(req.authUser, 'receipts') && !Array.isArray(data.receipts)) data.receipts = [];
    if (canAccessCollection(req.authUser, 'invoices') && !Array.isArray(data.invoices)) data.invoices = [];
    if (canAccessCollection(req.authUser, 'followUps') && !Array.isArray(data.followUps)) data.followUps = [];
    for (const collection of ['invoices', 'followUps']) {
      if (!Array.isArray(data[collection])) continue;
      const demoIds = demoPendingRecordIds[collection];
      const filtered = data[collection].filter(record => !demoIds.has(String(record?.id || '').toLowerCase()));
      if (filtered.length !== data[collection].length) {
        data[collection] = filtered;
        await query('UPDATE app_state SET data = ? WHERE collection = ?', [JSON.stringify(filtered), collection]);
      }
    }
    if (canAccessCollection(req.authUser, 'customers') && !Array.isArray(data.customers)) data.customers = [];
    if (Array.isArray(data.customers)) {
      const filteredCustomers = await removeCustomersWithoutSourceEnquiry(data.customers);
      if (filteredCustomers.length !== data.customers.length) {
        data.customers = filteredCustomers;
        await query('UPDATE app_state SET data = ? WHERE collection = ?', [JSON.stringify(filteredCustomers), 'customers']);
      }
    }
    if (Array.isArray(data.receipts)) {
      const filteredReceipts = data.receipts.filter(receipt => !belongsToDemoCustomer(receipt));
      if (filteredReceipts.length !== data.receipts.length) {
        data.receipts = filteredReceipts;
        await query('UPDATE app_state SET data = ? WHERE collection = ?', [JSON.stringify(filteredReceipts), 'receipts']);
      }
    }
    if (canAccessScreen(req.authUser, 'hrms-attendance')) {
      // Attendance records are read from the normalized MySQL table only.
      // Do not recreate deleted/missing rows from an old app_state snapshot.
      const records = await loadAttendanceRecords();
      data.attendance = records.filter(record => canSeeAttendanceRecord(req.authUser, record));
    }
    return res.json({ success: true, data });
  } catch (error) {
    console.error('[App data] MySQL read failed:', error.message);
    return res.status(503).json({ success: false, message: 'Could not load application data from MySQL.' });
  }
};

export const saveAppData = async (req, res) => {
  const input = req.body?.data;
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return res.status(400).json({ success: false, message: 'Expected a data object.' });
  }

  const allowedEntries = Object.entries(input).filter(([collection]) => {
    // Manual attendance status overrides are reserved for Super Admins.
    // Punch in/out uses its dedicated authenticated endpoints instead.
    if (collection === 'attendance' && !isSuperAdmin(req.authUser)) return false;
    return canAccessCollection(req.authUser, collection);
  });

  try {
    for (const [collection, value] of allowedEntries) {
      if (collection === 'attendance') {
        if (!Array.isArray(value)) continue;
        const ownRecords = value.filter(record => canSeeAttendanceRecord(req.authUser, record));
        for (const record of ownRecords) await persistAttendanceRecord(record);
        continue;
      }
      const persistValue = collection === 'customers' ? await removeCustomersWithoutSourceEnquiry(value) : value;
      const json = JSON.stringify(persistValue);
      if (json === undefined || Buffer.byteLength(json, 'utf8') > 12 * 1024 * 1024) {
        return res.status(413).json({ success: false, message: `Data for ${collection} is too large to save.` });
      }
      await query(
        `INSERT INTO app_state (collection, data) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE data = VALUES(data)`,
        [collection, json]
      );
    }
    return res.json({ success: true, saved: allowedEntries.map(([collection]) => collection) });
  } catch (error) {
    console.error('[App data] MySQL write failed:', error.message);
    return res.status(503).json({ success: false, message: 'Could not save application data to MySQL.' });
  }
};

export const deleteCustomerProfile = async (req, res) => {
  const requestedId = String(req.params.id || '').trim();
  if (!requestedId) return res.status(400).json({ success: false, message: 'A customer ID is required.' });
  const connection = await db.pool.getConnection();
  try {
    await connection.beginTransaction();
    const [stateRows] = await connection.execute('SELECT data FROM app_state WHERE collection = ? FOR UPDATE', ['customers']);
    const storedCustomers = stateRows.length ? parseData(stateRows[0].data) : [];
    const customerRows = Array.isArray(storedCustomers) ? storedCustomers : [];
    const target = customerRows.find(customer => String(customer?.id) === requestedId || String(customer?.customerId) === requestedId);
    if (!target) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Customer was not found in the saved Client Directory.' });
    }

    const remainingCustomers = customerRows.filter(customer => String(customer?.id) !== String(target.id)
      && String(customer?.customerId) !== String(target.customerId));
    await connection.execute('UPDATE app_state SET data = ? WHERE collection = ?', [JSON.stringify(remainingCustomers), 'customers']);
    // Keep the normalized row for AMC / financial history, but make it inactive.
    await connection.execute('UPDATE customers SET status = \'Inactive\' WHERE id = ? OR customer_id = ?', [target.id, target.customerId]);
    await connection.commit();
    return res.json({ success: true, data: { id: target.id, customerId: target.customerId } });
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    console.error('[Customers] MySQL delete failed:', error.message);
    return res.status(503).json({ success: false, message: 'Could not remove this customer from the saved Client Directory.' });
  } finally {
    connection.release();
  }
};
