import express from 'express';
import { 
  getLedgers, 
  createLedger, 
  getVouchers, 
  createVoucher, 
  getBalanceSheet 
} from '../controllers/accountController.js';

const router = express.Router();

router.get('/ledgers', getLedgers);
router.post('/ledgers', createLedger);
router.get('/vouchers', getVouchers);
router.post('/vouchers', createVoucher);
router.get('/balance-sheet', getBalanceSheet);

export default router;
