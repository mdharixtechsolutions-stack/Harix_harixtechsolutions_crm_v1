import { randomUUID } from 'node:crypto';
import db, { query } from '../config/db.js';

const dateOnly = value => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

const today = () => new Date().toISOString().slice(0, 10);

const contractFromRow = (row, serviceLogs = []) => ({
  id: row.id,
  contractNo: row.contract_no,
  customerId: row.customer_id,
  companyName: row.company_name,
  productName: row.product_name,
  contactPerson: row.contact_person || '',
  phone: row.phone || '',
  email: row.email || '',
  startDate: dateOnly(row.start_date),
  endDate: dateOnly(row.end_date),
  amcAmount: Number(row.annual_amount) || 0,
  dueAmount: Number(row.due_amount) || 0,
  slaTier: row.sla_tier,
  notes: row.notes || '',
  serviceVisitsCount: 4,
  completedVisitsCount: serviceLogs.length,
  serviceLogs,
  status: row.computed_status
});

const selectContracts = `
  SELECT c.id, c.contract_no, c.customer_id, c.company_name, c.product_name,
    DATE_FORMAT(c.start_date, '%Y-%m-%d') AS start_date,
    DATE_FORMAT(c.end_date, '%Y-%m-%d') AS end_date,
    c.annual_amount, c.due_amount, c.sla_tier, c.notes,
    cu.name AS contact_person, cu.phone, cu.email,
    CASE
      WHEN c.end_date < CURDATE() THEN 'Expired'
      WHEN c.end_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 'Expiring Soon'
      ELSE 'Active'
    END AS computed_status
  FROM amc_contracts c
  LEFT JOIN customers cu ON cu.id = c.customer_id`;

const loadContracts = async (whereClause = '', params = [], orderClause = '') => {
  const rows = await query(`${selectContracts} ${whereClause} ${orderClause}`, params);
  if (!rows.length) return [];
  const ids = rows.map(row => row.id);
  const placeholders = ids.map(() => '?').join(', ');
  const serviceLogs = await query(
    `SELECT id, contract_id, DATE_FORMAT(service_date, '%Y-%m-%d') AS date,
      technician, service_type AS serviceType, notes, status
     FROM amc_service_logs WHERE contract_id IN (${placeholders})
     ORDER BY service_date DESC, created_at DESC`,
    ids
  );
  const logsByContract = new Map();
  for (const log of serviceLogs) {
    const logs = logsByContract.get(log.contract_id) || [];
    logs.push({ id: log.id, date: log.date, technician: log.technician, serviceType: log.serviceType, notes: log.notes, status: log.status });
    logsByContract.set(log.contract_id, logs);
  }
  return rows.map(row => contractFromRow(row, logsByContract.get(row.id) || []));
};

async function ensureCustomer(customer) {
  const id = String(customer?.id || '').trim();
  const customerId = String(customer?.customerId || '').trim();
  const companyName = String(customer?.companyName || '').trim();
  const name = String(customer?.name || customer?.contactPerson || '').trim();
  const phone = String(customer?.phone || '').trim();
  if (!id || !customerId || !companyName || !name || !phone) {
    throw Object.assign(new Error('A saved client profile with customer ID, company, contact name, and phone is required.'), { status: 400 });
  }

  const [existing] = await query('SELECT id FROM customers WHERE id = ? OR customer_id = ? LIMIT 1', [id, customerId]);
  if (existing && existing.id !== id) {
    throw Object.assign(new Error('This customer ID is already linked to a different client record.'), { status: 409 });
  }

  await query(
    `INSERT INTO customers (
      id, customer_id, company_name, name, phone, email, address, city, state,
      active_products, total_orders_value, pending_outstanding, amc_due_amount, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
    ON DUPLICATE KEY UPDATE
      customer_id = VALUES(customer_id), company_name = VALUES(company_name),
      name = VALUES(name), phone = VALUES(phone), email = VALUES(email),
      address = VALUES(address), city = VALUES(city), state = VALUES(state),
      active_products = VALUES(active_products), total_orders_value = VALUES(total_orders_value),
      pending_outstanding = VALUES(pending_outstanding), amc_due_amount = VALUES(amc_due_amount)`,
    [
      id, customerId, companyName, name, phone, customer.email || null,
      customer.address || null, customer.district || customer.city || 'Chennai',
      customer.state || 'Tamil Nadu', JSON.stringify(customer.activeProducts || []),
      Number(customer.totalOrdersValue ?? customer.totalDealValue) || 0,
      Number(customer.pendingOutstanding) || 0, Number(customer.amcDueAmount) || 0
    ]
  );
}

export const getAMCContracts = async (_req, res) => {
  try {
    const contracts = await loadContracts('', [], 'ORDER BY c.end_date ASC, c.created_at DESC');
    return res.json({ success: true, data: contracts });
  } catch (error) {
    console.error('[AMC] MySQL read failed:', error.message);
    return res.status(503).json({ success: false, message: 'Could not load AMC contracts from MySQL.' });
  }
};

export const createAMCContract = async (req, res) => {
  const input = req.body || {};
  const amount = Number(input.amcAmount ?? input.annualAmount ?? input.contractAmount);
  const startDate = dateOnly(input.startDate) || today();
  const endDate = dateOnly(input.endDate) || (() => {
    const end = new Date(`${startDate}T12:00:00`);
    end.setFullYear(end.getFullYear() + 1);
    return end.toISOString().slice(0, 10);
  })();
  if (!Number.isFinite(amount) || amount <= 0 || endDate <= startDate) {
    return res.status(400).json({ success: false, message: 'Enter a valid annual AMC amount and a contract end date after its start date.' });
  }
  if (!String(input.productName || input.product || input.customer?.projectName || input.customer?.activeProducts?.[0] || '').trim()) {
    return res.status(400).json({ success: false, message: 'Select a product for this AMC contract.' });
  }

  const customer = input.customer || input;
  const id = String(input.id || `amc-${randomUUID()}`).slice(0, 64);
  const contractNo = String(input.contractNo || `AMC-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`).slice(0, 32);
  try {
    const existingContracts = await loadContracts('WHERE c.id = ?', [id]);
    if (existingContracts.length) return res.json({ success: true, data: existingContracts[0], alreadySaved: true });
    await ensureCustomer(customer);
    const customerId = String(customer.id);
    await query(
      `INSERT INTO amc_contracts
        (id, contract_no, customer_id, company_name, product_name, start_date, end_date, annual_amount, due_amount, status, sla_tier, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)`,
      [
        id, contractNo, customerId, String(input.companyName || customer.companyName).slice(0, 191),
        String(input.productName || input.product || customer.projectName || customer.activeProducts?.[0] || '').slice(0, 128),
        startDate, endDate, amount, Math.max(0, Number(input.dueAmount ?? amount) || 0),
        ['Standard', 'Gold', 'Platinum 24x7'].includes(input.slaTier) ? input.slaTier : 'Standard',
        input.notes ? String(input.notes) : null
      ]
    );
    const contracts = await loadContracts('WHERE c.id = ?', [id]);
    return res.status(201).json({ success: true, data: contracts[0] });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'This AMC contract number already exists. Please retry.' });
    console.error('[AMC] MySQL create failed:', error.message);
    return res.status(503).json({ success: false, message: 'Could not save the AMC contract to MySQL.' });
  }
};

export const renewAMCContract = async (req, res) => {
  const newAmount = req.body?.newAmount == null ? null : Number(req.body.newAmount);
  let newEndDate = dateOnly(req.body?.newEndDate);
  if (newAmount !== null && (!Number.isFinite(newAmount) || newAmount <= 0)) {
    return res.status(400).json({ success: false, message: 'Renewal amount must be greater than zero.' });
  }
  const connection = await db.pool.getConnection();
  try {
    await connection.beginTransaction();
    const [contracts] = await connection.execute(
      `SELECT *, DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date_text,
        DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date_text
       FROM amc_contracts WHERE id = ? FOR UPDATE`,
      [req.params.id]
    );
    if (!contracts.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'AMC contract not found.' });
    }
    const contract = contracts[0];
    const oldEndDate = dateOnly(contract.end_date_text);
    if (!newEndDate) {
      const renewedFrom = oldEndDate > today() ? oldEndDate : today();
      const end = new Date(`${renewedFrom}T12:00:00`);
      end.setFullYear(end.getFullYear() + 1);
      newEndDate = end.toISOString().slice(0, 10);
    }
    if (newEndDate <= oldEndDate) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Renewal end date must be later than the current contract expiry.' });
    }
    const annualAmount = newAmount ?? Number(contract.annual_amount);
    await connection.execute(
      `UPDATE amc_contracts SET start_date = ?, end_date = ?, annual_amount = ?,
        due_amount = due_amount + ?, status = 'Active' WHERE id = ?`,
      [oldEndDate > today() ? oldEndDate : today(), newEndDate, annualAmount, annualAmount, req.params.id]
    );
    await connection.commit();
    const refreshedContracts = await loadContracts('WHERE c.id = ?', [req.params.id]);
    return res.json({ success: true, data: refreshedContracts[0] });
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    console.error('[AMC] MySQL renewal failed:', error.message);
    return res.status(503).json({ success: false, message: 'Could not renew the AMC contract in MySQL.' });
  } finally {
    connection.release();
  }
};

export const addAMCServiceLog = async (req, res) => {
  const input = req.body || {};
  const contractIdentifier = String(req.params.id || '').trim();
  const notes = String(input.notes || '').trim();
  const technician = String(input.technician || '').trim();
  if (!notes || !technician) return res.status(400).json({ success: false, message: 'Technician and service notes are required.' });
  if (!contractIdentifier) return res.status(400).json({ success: false, message: 'Select a valid AMC contract.' });
  const serviceDate = dateOnly(input.date) || today();
  const id = `amclog-${randomUUID()}`;
  try {
    // Accept the internal DB key or the visible contract number. This keeps
    // existing/older AMC rows usable while always attaching the log by DB id.
    const contracts = await query(
      'SELECT id FROM amc_contracts WHERE id = ? OR contract_no = ? LIMIT 1',
      [contractIdentifier, contractIdentifier]
    );
    if (!contracts.length) return res.status(404).json({ success: false, message: 'AMC contract not found.' });
    await query(
      `INSERT INTO amc_service_logs (id, contract_id, service_date, technician, service_type, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Completed')`,
      [id, contracts[0].id, serviceDate, technician.slice(0, 128), String(input.serviceType || 'Preventive Service').slice(0, 128), notes]
    );
    const rows = await query(
      `SELECT id, service_date AS date, technician, service_type AS serviceType, notes, status
       FROM amc_service_logs WHERE id = ?`, [id]
    );
    return res.status(201).json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('[AMC] MySQL service log write failed:', error.message);
    return res.status(503).json({ success: false, message: 'Could not save the service log to MySQL.' });
  }
};

export const collectAMCContractPayment = async (req, res) => {
  const amount = Number(req.body?.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Enter a valid AMC payment amount.' });
  }
  const connection = await db.pool.getConnection();
  try {
    await connection.beginTransaction();
    const [contracts] = await connection.execute('SELECT due_amount FROM amc_contracts WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!contracts.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'AMC contract not found.' });
    }
    const due = Number(contracts[0].due_amount) || 0;
    if (amount > due + 0.01) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Payment is greater than this AMC contract’s outstanding amount.' });
    }
    await connection.execute('UPDATE amc_contracts SET due_amount = GREATEST(0, due_amount - ?) WHERE id = ?', [amount, req.params.id]);
    await connection.commit();
    const refreshedContracts = await loadContracts('WHERE c.id = ?', [req.params.id]);
    return res.json({ success: true, data: refreshedContracts[0] });
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    console.error('[AMC] MySQL payment allocation failed:', error.message);
    return res.status(503).json({ success: false, message: 'Could not update the AMC balance in MySQL.' });
  } finally {
    connection.release();
  }
};
