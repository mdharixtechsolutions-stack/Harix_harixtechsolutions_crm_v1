export const CustomerSchema = {
  customerId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  companyName: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String },
  address: { type: String },
  gstin: { type: String },
  activeProducts: [{ type: String }],
  totalOrdersValue: { type: Number, default: 0 },
  pendingOutstanding: { type: Number, default: 0 },
  amcDueAmount: { type: Number, default: 0 },
  status: { type: String, default: 'Active' },
  createdAt: { type: Date, default: Date.now }
};

export default CustomerSchema;
