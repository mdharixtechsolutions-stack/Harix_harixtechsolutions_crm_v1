// Schema definitions for Enquiry
export const EnquirySchema = {
  enquiryNo: { type: String, required: true, unique: true },
  date: { type: String, required: true },
  customerName: { type: String, required: true },
  companyName: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String },
  interestedProduct: { type: String, required: true },
  leadSource: { type: String, default: 'Direct Website' },
  industry: { type: String },
  budget: { type: Number, default: 0 },
  status: { type: String, default: 'New' }, // New, In Discussion, Quotation Sent, Converted, Lost
  assignedToName: { type: String, default: 'Hariharan S' },
  notes: { type: String },
  priority: { type: String, default: 'Medium' },
  convertedClientId: { type: String },
  createdAt: { type: Date, default: Date.now }
};

export default EnquirySchema;
