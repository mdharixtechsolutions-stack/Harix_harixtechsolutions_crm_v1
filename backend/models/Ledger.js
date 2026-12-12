export const LedgerSchema = {
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  group: { 
    type: String, 
    required: true,
    enum: [
      'Cash-in-hand', 
      'Bank Accounts', 
      'Sundry Debtors', 
      'Sundry Creditors', 
      'Direct Income', 
      'Indirect Expense', 
      'Current Liabilities', 
      'Fixed Assets',
      'Capital Account'
    ]
  },
  openingBalance: { type: Number, default: 0 },
  openingType: { type: String, default: 'Dr', enum: ['Dr', 'Cr'] },
  currentBalance: { type: Number, default: 0 },
  contactPerson: { type: String },
  phone: { type: String },
  email: { type: String },
  panGst: { type: String },
  createdAt: { type: Date, default: Date.now }
};

export default LedgerSchema;
