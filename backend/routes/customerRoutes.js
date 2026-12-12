import express from 'express';
import { 
  getCustomers, 
  createCustomer, 
  updateCustomer 
} from '../controllers/customerController.js';

const router = express.Router();

router.get('/', getCustomers);
router.post('/', createCustomer);
router.put('/:id', updateCustomer);

export default router;
