import express from 'express';
import { 
  getAMCContracts, 
  createAMCContract, 
  renewAMCContract 
} from '../controllers/amcController.js';

const router = express.Router();

router.get('/', getAMCContracts);
router.post('/', createAMCContract);
router.put('/:id/renew', renewAMCContract);

export default router;
