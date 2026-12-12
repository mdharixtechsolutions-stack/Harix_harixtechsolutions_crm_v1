import { randomUUID } from 'node:crypto';
import { query } from '../config/db.js';
import { getStore } from '../models/dbModel.js';

const asPayload = (value) => {
  if (!value) return {};
  if (typeof value === 'object' && !Buffer.isBuffer(value)) return value;
  try {
    return JSON.parse(Buffer.isBuffer(value) ? value.toString('utf8') : value);
  } catch {
    return {};
  }
};

const asDateString = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const date = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
};

const validationError = message => Object.assign(new Error(message), { status: 400 });

const toEnquiry = (row) => {
  const payload = asPayload(row.payload);
  const quoteAmount = Number(row.quote_amount) || 0;
  const source = row.source || payload.source || payload.leadSource || 'Direct';
  return {
    ...payload,
    id: row.id,
    enquiryNo: row.enquiry_no,
    companyName: row.company_name,
    customerName: row.customer_name,
    phone: row.phone,
    email: row.email || '',
    state: row.state || 'Tamil Nadu',
    district: row.district || 'Chennai',
    area: row.area || '',
    interestedProduct: row.interested_product || payload.interestedProduct || '',
    productCatalogId: row.product_catalog_id || '',
    source,
    leadSource: payload.leadSource || source,
    status: row.status || 'New',
    priority: row.priority || 'Medium',
    quoteAmount,
    quotationValue: Number(payload.quotationValue ?? quoteAmount) || 0,
    budget: Number(payload.budget ?? quoteAmount) || 0,
    assignedToName: row.assigned_to_name || payload.assignedToName || '',
    nextFollowUpDate: asDateString(row.next_follow_up_date) || payload.nextFollowUpDate || '',
    date: asDateString(row.enquiry_date) || payload.date || '',
    createdAt: payload.createdAt || row.created_at
  };
};

const normalizeEnquiry = (data, existing = {}) => {
  const merged = { ...existing, ...data };
  const generatedId = randomUUID();
  const companyName = String(merged.companyName || '').trim();
  const customerName = String(merged.customerName || '').trim();
  const phone = String(merged.phone || '').trim();
  const email = String(merged.email || '').trim();
  const productName = String(merged.interestedProduct || merged.projectName || '').trim();
  const phoneDigits = phone.replace(/\D/g, '');
  const quoteAmount = Number(merged.quoteAmount ?? merged.quotationValue ?? merged.budget ?? 0);
  const branches = Number(merged.totalBranches ?? 1);
  if (!companyName || !customerName || !phone) {
    throw validationError('Company name, contact person, and phone number are required.');
  }
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    throw validationError('Enter a phone number with 7 to 15 digits.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw validationError('Enter a valid email address.');
  }
  if (!Number.isFinite(quoteAmount) || quoteAmount < 0) {
    throw validationError('Quotation amount must be a valid non-negative number.');
  }
  if (!Number.isInteger(branches) || branches < 1) {
    throw validationError('Branch count must be a whole number greater than zero.');
  }
  if (merged.date && !asDateString(merged.date)) {
    throw validationError('Enquiry date must be a valid date.');
  }
  if (merged.nextFollowUpDate && !asDateString(merged.nextFollowUpDate)) {
    throw validationError('Follow-up date must be a valid date.');
  }
  const source = merged.source || merged.leadSource || 'Direct';
  return {
    ...merged,
    id: merged.id || `enq-${generatedId}`,
    enquiryNo: merged.enquiryNo || `ENQ-${Date.now()}-${generatedId.slice(0, 8).toUpperCase()}`,
    companyName,
    customerName,
    phone,
    email,
    state: merged.state || 'Tamil Nadu',
    district: merged.district || 'Chennai',
    area: merged.area || '',
    interestedProduct: productName,
    productCatalogId: merged.productCatalogId || null,
    source,
    status: merged.status || 'New',
    priority: merged.priority || 'Medium',
    quoteAmount,
    quotationValue: Number(merged.quotationValue ?? quoteAmount),
    budget: Number(merged.budget ?? quoteAmount),
    totalBranches: branches,
    assignedToName: merged.assignedToName || '',
    date: merged.date || new Date().toISOString().slice(0, 10),
    nextFollowUpDate: merged.nextFollowUpDate || null,
    createdAt: merged.createdAt || new Date().toISOString()
  };
};

const writeEnquiry = async (data, { allowUpdate = false } = {}) => {
  const enquiry = normalizeEnquiry(data);
  if (allowUpdate) {
    const duplicateNumbers = await query('SELECT id FROM enquiries WHERE enquiry_no = ? AND id <> ? LIMIT 1', [enquiry.enquiryNo, enquiry.id]);
    if (duplicateNumbers.length) throw Object.assign(new Error('This enquiry number is already assigned to another enquiry.'), { status: 409 });
  }
  if (enquiry.productCatalogId) {
    const products = await query('SELECT id FROM product_catalog WHERE id = ? LIMIT 1', [enquiry.productCatalogId]);
    if (!products.length) throw Object.assign(new Error('Selected product is no longer in the Master Catalog. Refresh the product list and select it again.'), { status: 400 });
  }
  const duplicateClause = allowUpdate ? `
    ON DUPLICATE KEY UPDATE
      company_name = VALUES(company_name), customer_name = VALUES(customer_name), phone = VALUES(phone),
      email = VALUES(email), state = VALUES(state), district = VALUES(district), area = VALUES(area),
      interested_product = VALUES(interested_product), product_catalog_id = VALUES(product_catalog_id), source = VALUES(source), status = VALUES(status),
      priority = VALUES(priority), quote_amount = VALUES(quote_amount), assigned_to_name = VALUES(assigned_to_name),
      next_follow_up_date = VALUES(next_follow_up_date), enquiry_date = VALUES(enquiry_date), payload = VALUES(payload)` : '';
  await query(
    `INSERT INTO enquiries (
      id, enquiry_no, company_name, customer_name, phone, email, state, district, area,
      interested_product, product_catalog_id, source, status, priority, quote_amount, assigned_to_name,
      next_follow_up_date, enquiry_date, payload
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ${duplicateClause}`,
    [
      enquiry.id,
      enquiry.enquiryNo,
      enquiry.companyName,
      enquiry.customerName,
      enquiry.phone,
      enquiry.email || null,
      enquiry.state,
      enquiry.district,
      enquiry.area || null,
      enquiry.interestedProduct,
      enquiry.productCatalogId,
      String(enquiry.source || enquiry.leadSource || 'Direct').slice(0, 191),
      enquiry.status,
      enquiry.priority,
      enquiry.quoteAmount,
      enquiry.assignedToName || null,
      asDateString(enquiry.nextFollowUpDate),
      asDateString(enquiry.date),
      JSON.stringify(enquiry)
    ]
  );
  const [saved] = await query('SELECT * FROM enquiries WHERE id = ?', [enquiry.id]);
  return toEnquiry(saved);
};

export const getEnquiries = async (req, res) => {
  try {
    const rows = await query('SELECT * FROM enquiries ORDER BY created_at DESC, enquiry_no DESC');
    return res.json({ success: true, data: rows.map(toEnquiry) });
  } catch (err) {
    console.error('[Enquiries] MySQL read failed:', err.message);
    return res.status(503).json({ success: false, message: 'Could not load enquiries from MySQL.' });
  }
};

export const createEnquiry = async (req, res) => {
  try {
    if (!req.body?.productCatalogId || !String(req.body?.interestedProduct || req.body?.projectName || '').trim()) {
      throw validationError('Select an available product from the Master Catalog.');
    }
    const enquiry = await writeEnquiry(req.body || {});
    return res.status(201).json({ success: true, data: enquiry });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ success: false, message: err.message });
    if (err.status === 409) return res.status(409).json({ success: false, message: err.message });
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'This enquiry number already exists. Refresh and submit again.' });
    console.error('[Enquiries] MySQL create failed:', err.message);
    return res.status(503).json({ success: false, message: 'Could not save enquiry to MySQL.' });
  }
};

export const updateEnquiry = async (req, res) => {
  try {
    const [rows] = await query('SELECT * FROM enquiries WHERE id = ?', [req.params.id]);
    if (!rows) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    const enquiry = await writeEnquiry({ ...toEnquiry(rows), ...(req.body || {}), id: rows.id }, { allowUpdate: true });
    return res.json({ success: true, data: enquiry });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ success: false, message: err.message });
    if (err.status === 409) return res.status(409).json({ success: false, message: err.message });
    console.error('[Enquiries] MySQL update failed:', err.message);
    return res.status(503).json({ success: false, message: 'Could not update enquiry in MySQL.' });
  }
};

export const deleteEnquiry = async (req, res) => {
  try {
    const result = await query('DELETE FROM enquiries WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    return res.json({ success: true, message: 'Enquiry deleted' });
  } catch (err) {
    console.error('[Enquiries] MySQL delete failed:', err.message);
    return res.status(503).json({ success: false, message: 'Could not delete enquiry from MySQL.' });
  }
};

export const convertEnquiryToCustomer = async (req, res) => {
  try {
    const [rows] = await query('SELECT * FROM enquiries WHERE id = ?', [req.params.id]);
    if (!rows) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    const enquiry = await writeEnquiry({ ...toEnquiry(rows), status: 'Converted' }, { allowUpdate: true });
    return res.json({ success: true, enquiry });
  } catch (err) {
    const records = getStore().enquiries;
    const index = records.findIndex(item => item.id === req.params.id);
    if (index < 0) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    records[index] = { ...records[index], status: 'Converted' };
    return res.json({ success: true, enquiry: records[index], storage: 'memory' });
  }
};

// Customer endpoints still use the existing in-memory fallback store.
export const getCustomers = async (req, res) => {
  try {
    const store = getStore();
    return res.json({ success: true, data: store.customers });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
