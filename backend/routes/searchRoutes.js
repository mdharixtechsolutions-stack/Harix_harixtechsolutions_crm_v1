import express from 'express';
import { 
  searchEnquiries, 
  searchCustomers, 
  getCustomerFinancialSummary 
} from '../controllers/searchController.js';

const router = express.Router();

router.get('/enquiries', searchEnquiries);
router.get('/customers', searchCustomers);
router.get('/customers/:customerId/financial-summary', getCustomerFinancialSummary);

export default router;
