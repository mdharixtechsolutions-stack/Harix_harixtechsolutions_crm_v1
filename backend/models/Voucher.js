export const VoucherSchema = {
  voucherNo: { type: String, required: true, unique: true },
  voucherType: { 
    type: String, 
    required: true, 
    enum: ['Receipt', 'Payment', 'Journal', 'Contra'] 
  },
  date: { type: String, required: true },
  debitLedgerId: { type: String, required: true },
  debitLedgerName: { type: String, required: true },
  creditLedgerId: { type: String, required: true },
  creditLedgerName: { type: String, required: true },
  amount: { type: Number, required: true },
  referenceNo: { type: String },
  chequeNo: { type: String },
  narration: { type: String },
  createdBy: { type: String, default: 'Admin' },
  createdAt: { type: Date, default: Date.now }
};

export default VoucherSchema;
