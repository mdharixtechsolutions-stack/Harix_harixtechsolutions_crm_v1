export const AMCSchema = {
  contractNo: { type: String, required: true, unique: true },
  clientName: { type: String, required: true },
  companyName: { type: String, required: true },
  product: { type: String, required: true },
  amcPlan: { type: String, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  contractAmount: { type: Number, required: true },
  paymentStatus: { type: String, default: 'Paid' },
  status: { type: String, default: 'Active' }, // Active, Expiring Soon, Expired, Renewed
  supportCallsCount: { type: Number, default: 0 },
  visitsCount: { type: Number, default: 0 }
};

export default AMCSchema;
