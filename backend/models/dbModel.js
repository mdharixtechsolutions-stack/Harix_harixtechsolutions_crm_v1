import db from '../config/db.js';
import { 
  initialEmployees, 
  initialEnquiries, 
  initialCustomers, 
  initialLedgers, 
  initialVouchers, 
  initialAttendanceRecords,
  initialCompanySettings 
} from '../../src/data/initialData.js';

// In-Memory fallback store with deep clone
const store = {
  users: [...initialEmployees],
  enquiries: [...initialEnquiries],
  customers: [...initialCustomers],
  ledgers: [...initialLedgers],
  vouchers: [...initialVouchers],
  attendance: [...initialAttendanceRecords],
  leaveRequests: [],
  settings: { ...initialCompanySettings }
};

export const getStore = () => store;

export default {
  store,
  getStore
};
