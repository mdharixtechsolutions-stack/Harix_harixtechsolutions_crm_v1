import { randomUUID } from 'node:crypto';
import { query } from '../config/db.js';

const mapProduct = row => ({
  id: row.id,
  productCode: row.product_code,
  productName: row.product_name,
  category: row.category,
  softwareGroup: row.software_group || row.group_name || '',
  softwareTypeId: row.software_type_id || '',
  basePrice: Number(row.base_price),
  defaultAmc: Number(row.default_amc),
  defaultAmcType: row.default_amc_type || 'percentage',
  description: row.description || ''
});

const catalogError = error => error?.code === 'ER_DUP_ENTRY'
  ? 'That catalog code or name already exists.'
  : 'The catalog change could not be saved.';
const normalizeCatalogName = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

export const getProducts = async (_req, res) => {
  try {
    const rows = await query(`SELECT p.id, p.product_code, p.product_name, p.category, p.software_group, p.software_type_id,
      g.group_name, base_price, default_amc, default_amc_type, description
      FROM product_catalog p
      LEFT JOIN software_catalog_types t ON t.id = p.software_type_id
      LEFT JOIN software_catalog_groups g ON g.id = t.group_id
      ORDER BY p.product_name`);
    return res.json({ success: true, data: rows.map(mapProduct) });
  } catch (error) {
    console.error('[Product catalog] Read failed:', error.message);
    return res.status(503).json({ success: false, message: 'Product catalog is temporarily unavailable.' });
  }
};

export const getSoftwareTypes = async (_req, res) => {
  try {
    const rows = await query(`SELECT t.id, t.group_id, g.group_name, t.type_name
      FROM software_catalog_types t
      INNER JOIN software_catalog_groups g ON g.id = t.group_id
      ORDER BY g.group_name, t.type_name`);
    return res.json({ success: true, data: rows.map(row => ({ id: row.id, groupId: row.group_id, groupName: row.group_name, typeName: row.type_name })) });
  } catch (error) {
    console.error('[Software type catalog] Read failed:', error.message);
    return res.status(503).json({ success: false, message: 'Software types are temporarily unavailable.' });
  }
};

export const getSoftwareGroups = async (_req, res) => {
  try {
    const rows = await query('SELECT id, group_name FROM software_catalog_groups ORDER BY group_name');
    return res.json({ success: true, data: rows.map(row => ({ id: row.id, groupName: row.group_name })) });
  } catch (error) {
    console.error('[Software group catalog] Read failed:', error.message);
    return res.status(503).json({ success: false, message: 'Software groups are temporarily unavailable.' });
  }
};

export const createSoftwareType = async (req, res) => {
  const groupName = String(req.body?.groupName || '').trim();
  const typeName = String(req.body?.typeName || '').trim();
  if (!groupName || !typeName) return res.status(400).json({ success: false, message: 'Software group and type are required.' });
  if (groupName.length > 128 || typeName.length > 128) return res.status(400).json({ success: false, message: 'Group and type names must be 128 characters or fewer.' });
  try {
    const groupId = `swgroup-${randomUUID()}`;
    await query('INSERT IGNORE INTO software_catalog_groups (id, group_name) VALUES (?, ?)', [groupId, groupName]);
    const groups = await query('SELECT id FROM software_catalog_groups WHERE group_name = ? LIMIT 1', [groupName]);
    const existingTypes = await query('SELECT type_name FROM software_catalog_types WHERE group_id = ?', [groups[0].id]);
    if (existingTypes.some(item => normalizeCatalogName(item.type_name) === normalizeCatalogName(typeName))) {
      return res.status(409).json({ success: false, message: 'This software type already exists in that group. Select the existing option instead.' });
    }
    const typeId = `swtype-${randomUUID()}`;
    await query('INSERT INTO software_catalog_types (id, group_id, type_name) VALUES (?, ?, ?)', [typeId, groups[0].id, typeName]);
    return res.status(201).json({ success: true, data: { id: typeId, groupId: groups[0].id, groupName, typeName } });
  } catch (error) {
    return res.status(error?.code === 'ER_DUP_ENTRY' ? 409 : 503).json({ success: false, message: catalogError(error) });
  }
};

export const deleteSoftwareType = async (req, res) => {
  try {
    const products = await query('SELECT COUNT(*) AS total FROM product_catalog WHERE software_type_id = ?', [req.params.id]);
    if (Number(products[0]?.total) > 0) {
      return res.status(409).json({ success: false, message: 'This software type is used by products. Change those products to another type before deleting it.' });
    }
    const result = await query('DELETE FROM software_catalog_types WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Software type was not found.' });
    return res.json({ success: true, id: req.params.id });
  } catch (error) {
    console.error('[Software type catalog] Delete failed:', error.message);
    if (error?.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ success: false, message: 'This software type is already used by a product and cannot be deleted yet.' });
    return res.status(503).json({ success: false, message: 'Software type could not be deleted.' });
  }
};

export const deleteSoftwareGroup = async (req, res) => {
  try {
    const types = await query('SELECT COUNT(*) AS total FROM software_catalog_types WHERE group_id = ?', [req.params.id]);
    if (Number(types[0]?.total) > 0) {
      return res.status(409).json({ success: false, message: 'Delete or move the software types in this group first.' });
    }
    const result = await query('DELETE FROM software_catalog_groups WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Software group was not found.' });
    return res.json({ success: true, id: req.params.id });
  } catch (error) {
    console.error('[Software group catalog] Delete failed:', error.message);
    if (error?.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ success: false, message: 'Delete the software types in this group first.' });
    return res.status(503).json({ success: false, message: 'Software group could not be deleted.' });
  }
};

export const getProductOptions = async (_req, res) => {
  try {
    const rows = await query(`SELECT id, product_code, product_name, base_price, default_amc, default_amc_type
      FROM product_catalog ORDER BY product_name`);
    const unique = new Map();
    for (const row of rows) {
      const key = String(row.product_name || '').trim().toLocaleLowerCase();
      if (!key || unique.has(key)) continue;
      unique.set(key, {
        id: row.id,
        productCode: row.product_code,
        productName: row.product_name,
        basePrice: Number(row.base_price),
        defaultAmc: Number(row.default_amc),
        defaultAmcType: row.default_amc_type || 'percentage'
      });
    }
    return res.json({ success: true, data: [...unique.values()] });
  } catch (error) {
    console.error('[Product catalog] Options read failed:', error.message);
    return res.status(503).json({ success: false, message: 'Product options are temporarily unavailable.' });
  }
};

export const createProduct = async (req, res) => {
  const body = req.body || {};
  const productCode = String(body.productCode || '').trim().toUpperCase();
  const productName = String(body.productName || '').trim();
  const softwareTypeId = String(body.softwareTypeId || '').trim();
  const basePrice = Number(body.basePrice);
  const defaultAmc = Number(body.defaultAmc);
  const defaultAmcType = body.defaultAmcType === 'amount' ? 'amount' : 'percentage';
  if (!productCode || !productName || !softwareTypeId || !Number.isFinite(basePrice) || basePrice < 0 || !Number.isFinite(defaultAmc) || defaultAmc < 0 || (defaultAmcType === 'percentage' && defaultAmc > 100)) {
    return res.status(400).json({ success: false, message: 'Choose a software type and enter a product code, name, valid price, and a valid AMC value.' });
  }
  try {
    const typeRows = await query(`SELECT t.type_name, g.group_name FROM software_catalog_types t
      INNER JOIN software_catalog_groups g ON g.id = t.group_id WHERE t.id = ? LIMIT 1`, [softwareTypeId]);
    if (!typeRows.length) return res.status(400).json({ success: false, message: 'Choose a software type from the current catalog.' });
    const product = { id: `prod-${randomUUID()}`, productCode, productName, category: typeRows[0].type_name, softwareGroup: typeRows[0].group_name, softwareTypeId, basePrice, defaultAmc, defaultAmcType, description: String(body.description || '').trim() };
    await query(`INSERT INTO product_catalog (id, product_code, product_name, category, software_group, software_type_id, base_price, default_amc, default_amc_type, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [product.id, product.productCode, product.productName, product.category, product.softwareGroup, product.softwareTypeId, product.basePrice, product.defaultAmc, product.defaultAmcType, product.description || null]);
    return res.status(201).json({ success: true, data: product });
  } catch (error) {
    return res.status(error?.code === 'ER_DUP_ENTRY' ? 409 : 503).json({ success: false, message: catalogError(error) });
  }
};

export const updateProduct = async (req, res) => {
  const body = req.body || {};
  const productCode = String(body.productCode || '').trim().toUpperCase();
  const productName = String(body.productName || '').trim();
  const softwareTypeId = String(body.softwareTypeId || '').trim();
  const basePrice = Number(body.basePrice);
  const defaultAmc = Number(body.defaultAmc);
  const defaultAmcType = body.defaultAmcType === 'amount' ? 'amount' : 'percentage';
  if (!productCode || !productName || !softwareTypeId || !Number.isFinite(basePrice) || basePrice < 0 || !Number.isFinite(defaultAmc) || defaultAmc < 0 || (defaultAmcType === 'percentage' && defaultAmc > 100)) {
    return res.status(400).json({ success: false, message: 'Choose a software type and enter a product code, name, valid price, and a valid AMC value.' });
  }
  try {
    const typeRows = await query(`SELECT t.type_name, g.group_name FROM software_catalog_types t
      INNER JOIN software_catalog_groups g ON g.id = t.group_id WHERE t.id = ? LIMIT 1`, [softwareTypeId]);
    if (!typeRows.length) return res.status(400).json({ success: false, message: 'Choose a software type from the current catalog.' });
    const category = typeRows[0].type_name;
    const softwareGroup = typeRows[0].group_name;
    const result = await query(`UPDATE product_catalog SET product_code = ?, product_name = ?, category = ?, software_group = ?, software_type_id = ?, base_price = ?, default_amc = ?, default_amc_type = ?, description = ? WHERE id = ?`,
      [productCode, productName, category, softwareGroup, softwareTypeId, basePrice, defaultAmc, defaultAmcType, String(body.description || '').trim() || null, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Product was not found.' });
    return res.json({ success: true, data: { id: req.params.id, productCode, productName, category, softwareGroup, softwareTypeId, basePrice, defaultAmc, defaultAmcType, description: String(body.description || '').trim() } });
  } catch (error) {
    return res.status(error?.code === 'ER_DUP_ENTRY' ? 409 : 503).json({ success: false, message: catalogError(error) });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const result = await query('DELETE FROM product_catalog WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Product was not found.' });
    return res.json({ success: true, id: req.params.id });
  } catch (error) {
    console.error('[Product catalog] Delete failed:', error.message);
    return res.status(503).json({ success: false, message: 'Product could not be deleted.' });
  }
};

export const initializeCatalogData = async () => {
  await query('ALTER TABLE product_catalog MODIFY COLUMN default_amc DECIMAL(14,2) NOT NULL DEFAULT 0.00');
  const amcTypeColumn = await query("SHOW COLUMNS FROM product_catalog LIKE 'default_amc_type'");
  if (!amcTypeColumn.length) {
    await query("ALTER TABLE product_catalog ADD COLUMN default_amc_type ENUM('amount', 'percentage') NOT NULL DEFAULT 'percentage' AFTER default_amc");
  }
  const softwareGroupColumn = await query("SHOW COLUMNS FROM product_catalog LIKE 'software_group'");
  if (!softwareGroupColumn.length) await query('ALTER TABLE product_catalog ADD COLUMN software_group VARCHAR(128) DEFAULT NULL AFTER category');
  const softwareTypeColumn = await query("SHOW COLUMNS FROM product_catalog LIKE 'software_type_id'");
  if (!softwareTypeColumn.length) await query('ALTER TABLE product_catalog ADD COLUMN software_type_id VARCHAR(64) DEFAULT NULL AFTER software_group');

  const softwareOptions = [
    ['Project Category', 'CRM'], ['Project Category', 'ERP'],
    ['Project Category', 'Website'], ['Project Category', 'Digital Marketing'],
    ['Moi Tech Software', 'Moi 360'],
    ['ERP Software', 'Milk 360'], ['ERP Software', 'JCB 360'], ['ERP Software', 'Crusher 360'],
    ['ERP Software', 'Petrol 360'], ['ERP Software', 'DSA 360'], ['ERP Software', 'Realestate 360'],
    ['ERP Software', 'Build 360'], ['ERP Software', 'Logistic 360'], ['ERP Software', 'Transport 360'],
    ['ERP Software', 'Restaurant 360'], ['ERP Software', 'AI Garage 360'], ['ERP Software', 'Meat 360'],
    ['ERP Software', 'HRM 360']
  ];
  for (const [groupName, typeName] of softwareOptions) {
    const groupId = `swgroup-${groupName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    await query('INSERT IGNORE INTO software_catalog_groups (id, group_name) VALUES (?, ?)', [groupId, groupName]);
    const groups = await query('SELECT id FROM software_catalog_groups WHERE group_name = ? LIMIT 1', [groupName]);
    const typeId = `swtype-${groupName}-${typeName}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    await query('INSERT IGNORE INTO software_catalog_types (id, group_id, type_name) VALUES (?, ?, ?)', [typeId, groups[0].id, typeName]);
  }
  const foreignKey = await query(`SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_catalog' AND COLUMN_NAME = 'software_type_id'
    AND REFERENCED_TABLE_NAME = 'software_catalog_types' LIMIT 1`);
  if (!foreignKey.length) {
    await query('ALTER TABLE product_catalog ADD CONSTRAINT fk_product_software_type FOREIGN KEY (software_type_id) REFERENCES software_catalog_types (id) ON DELETE RESTRICT');
  }
  const enquiryProductColumn = await query("SHOW COLUMNS FROM enquiries LIKE 'product_catalog_id'");
  if (!enquiryProductColumn.length) await query('ALTER TABLE enquiries ADD COLUMN product_catalog_id VARCHAR(64) DEFAULT NULL AFTER interested_product');
  const enquiryProductIndex = await query("SHOW INDEX FROM enquiries WHERE Key_name = 'idx_enq_product_catalog'");
  if (!enquiryProductIndex.length) await query('ALTER TABLE enquiries ADD INDEX idx_enq_product_catalog (product_catalog_id)');
  const enquiryProductForeignKey = await query(`SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'enquiries' AND COLUMN_NAME = 'product_catalog_id'
    AND REFERENCED_TABLE_NAME = 'product_catalog' LIMIT 1`);
  if (!enquiryProductForeignKey.length) await query('ALTER TABLE enquiries ADD CONSTRAINT fk_enquiry_product_catalog FOREIGN KEY (product_catalog_id) REFERENCES product_catalog (id) ON DELETE SET NULL');
  const unlinkedProducts = await query('SELECT id, category FROM product_catalog WHERE software_type_id IS NULL');
  for (const product of unlinkedProducts) {
    const groupName = 'Other Software';
    const groupId = 'swgroup-other-software';
    await query('INSERT IGNORE INTO software_catalog_groups (id, group_name) VALUES (?, ?)', [groupId, groupName]);
    const typeId = `swtype-other-${String(product.category || 'uncategorized').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.slice(0, 64);
    await query('INSERT IGNORE INTO software_catalog_types (id, group_id, type_name) VALUES (?, ?, ?)', [typeId, groupId, String(product.category || 'Uncategorized').slice(0, 128)]);
    const types = await query('SELECT id FROM software_catalog_types WHERE group_id = ? AND type_name = ? LIMIT 1', [groupId, String(product.category || 'Uncategorized').slice(0, 128)]);
    await query('UPDATE product_catalog SET software_group = ?, software_type_id = ? WHERE id = ?', [groupName, types[0].id, product.id]);
  }
  const rows = await query("SELECT collection, data FROM app_state WHERE collection IN ('productMasters', 'serviceMasters', 'products')");
  const demoProductCodes = new Set(['HLTH-HOSP-360', 'POS-RET-360', 'ERP-TEX-2026', 'LOG-FLEET-360', 'EDU-SCH-360', 'FIN-GST-HUB', 'HR-PAY-360', 'CLOUD-BESPOKE']);
  const demoProductIds = new Set(['prod-101', 'prod-102', 'prod-103', 'prod-104', 'prod-105', 'prod-106', 'prod-107', 'prod-108']);
  for (const row of rows) {
    let values;
    try { values = Array.isArray(row.data) ? row.data : JSON.parse(row.data); } catch { values = []; }
    if (!Array.isArray(values)) continue;
    if (row.collection === 'productMasters') {
      for (const value of values) {
        const code = String(value?.productCode || '').trim().toUpperCase();
        const name = String(value?.productName || '').trim();
        const category = String(value?.category || value?.softwareType || '').trim();
        const price = Number(value?.basePrice);
        const amc = Number(value?.defaultAmc);
        if (!code || demoProductCodes.has(code) || demoProductIds.has(String(value.id || '')) || !name || !category || !Number.isFinite(price) || price < 0 || !Number.isFinite(amc) || amc < 0 || amc > 100) continue;
        const groupName = 'Other Software';
        const groupId = 'swgroup-other-software';
        await query('INSERT IGNORE INTO software_catalog_groups (id, group_name) VALUES (?, ?)', [groupId, groupName]);
        const typeId = `swtype-other-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.slice(0, 64);
        await query('INSERT IGNORE INTO software_catalog_types (id, group_id, type_name) VALUES (?, ?, ?)', [typeId, groupId, category.slice(0, 128)]);
        const types = await query('SELECT id FROM software_catalog_types WHERE group_id = ? AND type_name = ? LIMIT 1', [groupId, category.slice(0, 128)]);
        const amcType = value.defaultAmcType === 'amount' ? 'amount' : 'percentage';
        await query(`INSERT IGNORE INTO product_catalog (id, product_code, product_name, category, software_group, software_type_id, base_price, default_amc, default_amc_type, description)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [String(value.id || `prod-${randomUUID()}`), code, name, category, groupName, types[0].id, price, amc, amcType, String(value.description || '').trim() || null]);
      }
    } else if (row.collection === 'serviceMasters') {
      for (const value of values) {
        const code = String(value?.serviceCode || '').trim().toUpperCase();
        const name = String(value?.serviceName || '').trim();
        if (!code || !name) continue;
        await query('INSERT IGNORE INTO service_catalog (id, service_code, service_name, description, terms) VALUES (?, ?, ?, ?, ?)',
          [String(value.id || `service-${randomUUID()}`), code, name, String(value.description || '').trim() || null, String(value.terms || '').trim() || null]);
      }
    }
  }
  await query("DELETE FROM app_state WHERE collection IN ('productMasters', 'serviceMasters', 'products')");
};
