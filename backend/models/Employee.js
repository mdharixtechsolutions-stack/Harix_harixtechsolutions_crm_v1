export const EmployeeSchema = {
  empCode: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, required: true },
  department: { type: String, required: true },
  designation: { type: String, required: true },
  role: { type: String, default: 'Developer', enum: ['Admin', 'Developer', 'Sales', 'HR', 'Accountant'] },
  username: { type: String, required: true },
  password: { type: String, required: true },
  shiftStart: { type: String, default: '09:30 AM' },
  shiftEnd: { type: String, default: '06:00 PM' },
  joinDate: { type: String, required: true },
  basicSalary: { type: Number, default: 0 },
  hra: { type: Number, default: 0 },
  allowances: { type: Number, default: 0 },
  deductions: { type: Number, default: 0 },
  status: { type: String, default: 'Active' },
  createdAt: { type: Date, default: Date.now }
};

export default EmployeeSchema;
