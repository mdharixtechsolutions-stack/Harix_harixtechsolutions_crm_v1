import { generateInvoicePDF as downloadInvoicePDF, generateReceiptPDF as downloadReceiptPDF } from './pdfGenerator';

export const generateInvoicePDF = (invoice, settings) => downloadInvoicePDF(invoice, settings);

export const generatePaymentReceiptPDF = (payment, settings) => downloadReceiptPDF({
  ...payment,
  isPartPayment: true
}, settings);

export const generatePartPaymentInvoicePDF = generatePaymentReceiptPDF;

export const generateReceiptPDF = (receipt, settings) => downloadReceiptPDF(receipt, settings);
