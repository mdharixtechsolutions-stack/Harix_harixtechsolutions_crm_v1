import { randomUUID } from 'node:crypto';
import { query } from '../config/db.js';

const TASK_CATEGORIES = new Set([
  'Bug Fix', 'Feature Development', 'Server / Deployment',
  'Client Support', 'AMC Maintenance', 'Code Review'
]);
const TASK_PRIORITIES = new Set(['Low', 'Medium', 'High', 'Urgent']);
const TASK_STATUSES = new Set(['Open', 'In Progress', 'Completed', 'Delayed']);
const toDateString = value => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  const text = String(value || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text ? null : text;
};
const parseJson = value => {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return null; }
};
const dbStatus = status => status === 'Open' ? 'Pending' : status;
const appStatus = status => status === 'Pending' ? 'Open' : status === 'Testing / QA' ? 'In Progress' : status;

const taskFromRow = row => ({
  id: row.id,
  taskNo: row.task_code,
  taskId: row.task_code,
  title: row.title,
  description: row.description || '',
  remarks: row.description || '',
  category: row.category,
  project: row.category,
  priority: row.priority,
  status: appStatus(row.status),
  assignedToId: row.assigned_to_id || '',
  assignedToName: row.assigned_to_name,
  relatedClientId: row.related_client_id || '',
  clientId: row.related_client_id || '',
  clientName: row.related_client_name || 'General Task',
  companyName: row.related_client_name || 'General Task',
  deadline: toDateString(row.deadline_text ?? row.deadline),
  dueDate: toDateString(row.deadline_text ?? row.deadline),
  estimatedHours: Number(row.estimated_hours) || 0,
  actualHoursWorked: Number(row.logged_hours) || 0,
  progressPercent: row.status === 'Completed' ? 100 : (row.status === 'In Progress' || row.status === 'Testing / QA' ? 50 : 0),
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

export const getTasks = async (_req, res) => {
  try {
    const rows = await query("SELECT tasks.*, DATE_FORMAT(deadline, '%Y-%m-%d') AS deadline_text FROM tasks ORDER BY created_at DESC, task_code DESC");
    return res.json({ success: true, data: rows.map(taskFromRow) });
  } catch (error) {
    console.error('[Tasks] MySQL read failed:', error.message);
    return res.status(503).json({ success: false, message: 'Tasks could not be loaded from MySQL.' });
  }
};

export const getTaskOptions = async (_req, res) => {
  try {
    const [employees, customerRows] = await Promise.all([
      query("SELECT id, emp_code, name, designation, avatar_url FROM users WHERE status = 'Active' ORDER BY name"),
      query("SELECT data FROM app_state WHERE collection = 'customers' LIMIT 1")
    ]);
    const storedCustomers = parseJson(customerRows[0]?.data);
    const clients = Array.isArray(storedCustomers) ? storedCustomers
      .filter(customer => customer && (customer.id || customer.customerId) && (customer.companyName || customer.name))
      .map(customer => ({
        id: String(customer.id || customer.customerId),
        customerId: String(customer.customerId || customer.id),
        companyName: String(customer.companyName || customer.name),
        branches: Number(customer.branches || customer.totalBranches) || 1,
        projectName: String(customer.projectName || ''),
        activeProducts: Array.isArray(customer.activeProducts) ? customer.activeProducts.map(String) : []
      })) : [];
    return res.json({
      success: true,
      data: {
        employees: employees.map(employee => ({ id: employee.id, empCode: employee.emp_code, name: employee.name, designation: employee.designation || 'Staff', avatar: employee.avatar_url || '' })),
        clients
      }
    });
  } catch (error) {
    console.error('[Tasks] Could not load assignment options:', error.message);
    return res.status(503).json({ success: false, message: 'Task clients and staff could not be loaded from MySQL.' });
  }
};

export const createTask = async (req, res) => {
  const body = req.body || {};
  const title = String(body.title || '').trim();
  const description = String(body.description ?? body.remarks ?? '').trim();
  const clientId = String(body.relatedClientId || body.clientId || '').trim();
  const assignedToId = String(body.assignedToId || req.authUser?.id || '').trim();
  const priority = String(body.priority || 'Medium');
  const status = String(body.status || 'Open');
  const category = String(body.category || body.project || 'Feature Development');
  const deadline = toDateString(body.deadline || body.dueDate);
  const estimatedHours = Number(body.estimatedHours ?? 0);

  if (!title) return res.status(400).json({ success: false, message: 'Task title is required.' });
  if (title.length > 255) return res.status(400).json({ success: false, message: 'Task title must be 255 characters or fewer.' });
  if (!clientId) return res.status(400).json({ success: false, message: 'Select a registered client.' });
  if (!assignedToId) return res.status(400).json({ success: false, message: 'Select an active staff member.' });
  if (!deadline) return res.status(400).json({ success: false, message: 'Enter a valid due date.' });
  if (!TASK_CATEGORIES.has(category)) return res.status(400).json({ success: false, message: 'Select a valid task category.' });
  if (!TASK_PRIORITIES.has(priority)) return res.status(400).json({ success: false, message: 'Select a valid task priority.' });
  if (!TASK_STATUSES.has(status)) return res.status(400).json({ success: false, message: 'Select a valid task status.' });
  if (!Number.isFinite(estimatedHours) || estimatedHours < 0 || estimatedHours > 999.99) return res.status(400).json({ success: false, message: 'Estimated hours must be between 0 and 999.99.' });

  try {
    const [customerRows, employeeRows] = await Promise.all([
      query("SELECT data FROM app_state WHERE collection = 'customers' LIMIT 1"),
      query("SELECT id, name FROM users WHERE id = ? AND status = 'Active' LIMIT 1", [assignedToId])
    ]);
    const customers = parseJson(customerRows[0]?.data);
    const customer = Array.isArray(customers) ? customers.find(item => String(item?.id || item?.customerId) === clientId) : null;
    const employee = employeeRows[0];
    if (!customer) return res.status(400).json({ success: false, message: 'That client is no longer registered. Refresh the task form and select a current client.' });
    if (!employee) return res.status(400).json({ success: false, message: 'That staff account is no longer active. Refresh the task form and select active staff.' });

    const id = randomUUID();
    const taskCode = `TSK-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${randomUUID().slice(0, 12).toUpperCase()}`;
    const clientName = String(customer.companyName || customer.name || '').trim();
    await query(
      `INSERT INTO tasks (id, task_code, title, description, category, priority, status,
       assigned_to_id, assigned_to_name, related_client_id, related_client_name, deadline, estimated_hours)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, taskCode, title, description || null, category, priority, dbStatus(status), employee.id, employee.name, clientId, clientName, deadline, estimatedHours]
    );
    const rows = await query("SELECT tasks.*, DATE_FORMAT(deadline, '%Y-%m-%d') AS deadline_text FROM tasks WHERE id = ? LIMIT 1", [id]);
    return res.status(201).json({ success: true, data: taskFromRow(rows[0]) });
  } catch (error) {
    console.error('[Tasks] MySQL create failed:', error.message);
    return res.status(503).json({ success: false, message: 'Task could not be saved to MySQL.' });
  }
};

export const updateTask = async (req, res) => {
  const id = String(req.params.id || '').trim();
  const status = String(req.body?.status || '');
  if (!TASK_STATUSES.has(status)) return res.status(400).json({ success: false, message: 'Select a valid task status.' });
  try {
    const result = await query('UPDATE tasks SET status = ? WHERE id = ?', [dbStatus(status), id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Task not found. Refresh the task list and try again.' });
    const rows = await query("SELECT tasks.*, DATE_FORMAT(deadline, '%Y-%m-%d') AS deadline_text FROM tasks WHERE id = ? LIMIT 1", [id]);
    return res.json({ success: true, data: taskFromRow(rows[0]) });
  } catch (error) {
    console.error('[Tasks] MySQL status update failed:', error.message);
    return res.status(503).json({ success: false, message: 'Task status could not be saved to MySQL.' });
  }
};
