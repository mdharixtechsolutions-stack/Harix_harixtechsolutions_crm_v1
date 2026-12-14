import express from 'express';
import { 
  loginUser, 
  checkPunchStatus, 
  recordAttendancePunch,
  recordAttendancePunchOut
} from '../controllers/authController.js';
import { 
  getEnquiries, 
  createEnquiry, 
  updateEnquiry, 
  deleteEnquiry, 
  convertEnquiryToCustomer,
  getCustomers 
} from '../controllers/crmController.js';
import { 
  getLedgers, 
  createLedger, 
  getVouchers, 
  createVoucher 
} from '../controllers/accountsController.js';
import { 
  getAttendance, 
  getLeaves, 
  createLeaveRequest, 
  updateLeaveStatus,
  deleteLeaveRequest
} from '../controllers/hrmsController.js';
import { getStore } from '../models/dbModel.js';
import { authenticate, requireAnyScreen, requireScreen, requireSuperAdmin } from '../middleware/auth.js';
import { getSession } from '../controllers/authController.js';
import { getEmployees, createEmployee, updateEmployee, deleteEmployee } from '../controllers/employeeController.js';
import { getIsConnected } from '../config/db.js';
import { deleteCustomerProfile, getAppData, saveAppData } from '../controllers/appDataController.js';
import { createProduct, createSoftwareType, deleteProduct, deleteSoftwareGroup, deleteSoftwareType, getProductOptions, getProducts, getSoftwareGroups, getSoftwareTypes, updateProduct } from '../controllers/catalogController.js';
import { createTask, getTaskOptions, getTasks, updateTask } from '../controllers/taskController.js';
import { addAMCServiceLog, collectAMCContractPayment, createAMCContract, getAMCContracts, renewAMCContract } from '../controllers/amcController.js';
import { addPayrollPermission, getPayrollData, savePayrollRuns } from '../controllers/payrollController.js';

const router = express.Router();

// --- Health Check ---
router.get('/health', (req, res) => {
  res.json({ status: 'ok', apiVersion: 5, database: getIsConnected() ? 'connected' : 'disconnected', timestamp: new Date().toISOString(), service: 'Harix Tech CRM REST API' });
});

// --- Auth & Attendance ---
router.post('/auth/login', loginUser);
router.use(authenticate);
router.get('/auth/session', getSession);
router.get('/app-data', getAppData);
router.put('/app-data', saveAppData);
router.get('/auth/punch-status', checkPunchStatus);
router.post('/auth/punch', recordAttendancePunch);
router.post('/auth/punch-out', recordAttendancePunchOut);

// --- Product Master Catalog ---
router.get('/catalog/product-options', requireAnyScreen('master', 'crm', 'client'), getProductOptions);
router.get('/catalog/software-types', requireScreen('master'), getSoftwareTypes);
router.post('/catalog/software-types', requireScreen('master'), createSoftwareType);
router.delete('/catalog/software-types/:id', requireScreen('master'), deleteSoftwareType);
router.get('/catalog/software-groups', requireScreen('master'), getSoftwareGroups);
router.delete('/catalog/software-groups/:id', requireScreen('master'), deleteSoftwareGroup);
router.get('/catalog/products', requireScreen('master'), getProducts);
router.post('/catalog/products', requireScreen('master'), createProduct);
router.put('/catalog/products/:id', requireScreen('master'), updateProduct);
router.delete('/catalog/products/:id', requireScreen('master'), deleteProduct);

// --- CRM & Enquiries ---
router.use('/enquiries', requireScreen('crm'));
router.get('/enquiries', getEnquiries);
router.post('/enquiries', createEnquiry);
router.put('/enquiries/:id', updateEnquiry);
router.delete('/enquiries/:id', deleteEnquiry);
router.post('/enquiries/:id/convert', convertEnquiryToCustomer);

// --- Customers & Client Directory ---
router.use('/customers', requireScreen('client'));
router.get('/customers', getCustomers);
router.delete('/customers/:id', deleteCustomerProfile);

// --- Accounts & Ledgers ---
router.use('/ledgers', requireScreen('accounts'));
router.use('/vouchers', requireScreen('accounts'));
router.get('/ledgers', getLedgers);
router.post('/ledgers', createLedger);
router.get('/vouchers', getVouchers);
router.post('/vouchers', createVoucher);

// --- HRMS & Staff ---
router.get('/employees', requireScreen('hrms-employees'), getEmployees);
router.post('/employees', requireSuperAdmin, createEmployee);
router.put('/employees/:id', requireSuperAdmin, updateEmployee);
router.delete('/employees/:id', requireSuperAdmin, deleteEmployee);
router.get('/attendance', requireScreen('hrms-attendance'), getAttendance);
router.get('/leaves', getLeaves);
router.post('/leaves', createLeaveRequest);
router.put('/leaves/:id/status', requireScreen('hrms-leaves'), updateLeaveStatus);
router.delete('/leaves/:id', requireScreen('hrms-leaves'), deleteLeaveRequest);
router.get('/payroll', requireScreen('hrms-payroll'), getPayrollData);
router.post('/payroll/permissions', requireScreen('hrms-payroll'), addPayrollPermission);
router.post('/payroll/save', requireScreen('hrms-payroll'), savePayrollRuns);

// --- AMC Contracts ---
router.use('/amc', requireScreen('amc'));
router.get('/amc', getAMCContracts);
router.post('/amc', createAMCContract);
router.put('/amc/:id/renew', renewAMCContract);
router.post('/amc/:id/service-logs', addAMCServiceLog);
router.post('/amc/:id/collect', collectAMCContractPayment);

// --- Tasks ---
router.use('/tasks', requireScreen('tasks'));
router.get('/tasks', getTasks);
router.get('/tasks/options', getTaskOptions);
router.post('/tasks', createTask);
router.put('/tasks/:id', updateTask);

// --- Settings ---
router.use('/settings', requireScreen('settings'));
router.get('/settings', (req, res) => {
  const store = getStore();
  res.json({ success: true, data: store.settings });
});

router.put('/settings', (req, res) => {
  const store = getStore();
  store.settings = { ...store.settings, ...req.body };
  res.json({ success: true, data: store.settings });
});

export default router;
