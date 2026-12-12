import express from 'express';
import { 
  getEmployees, 
  createEmployee, 
  updateEmployee, 
  recordAttendance 
} from '../controllers/employeeController.js';

const router = express.Router();

router.get('/', getEmployees);
router.post('/', createEmployee);
router.put('/:id', updateEmployee);
router.post('/attendance', recordAttendance);

export default router;
