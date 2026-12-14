import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { numberToWords } from './numberToWords';
import { drawHarixDocumentBrand } from './pdfBranding';
import harixLogoDataUrl from '../../assets/pdf_logo.png?inline';
import companySignatureDataUrl from '../../assets/sign.png?inline';

const safePdfCell = (value) => {
  if (value === null || value === undefined || value === '') return '0';
  if (typeof value === 'number') return Number.isFinite(value) ? value.toLocaleString('en-IN') : '0';
  return String(value);
};

const printPdfDocument = (doc, filename) => {
  const pdfUrl = URL.createObjectURL(doc.output('blob'));
  const printWindow = window.open(pdfUrl, '_blank');
  if (!printWindow) {
    URL.revokeObjectURL(pdfUrl);
    doc.save(filename);
    return false;
  }

  let printStarted = false;
  const startPrint = () => {
    if (printStarted || printWindow.closed) return;
    printStarted = true;
    printWindow.focus();
    printWindow.print();
  };
  printWindow.addEventListener('load', () => window.setTimeout(startPrint, 300), { once: true });
  printWindow.addEventListener('afterprint', () => {
    window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 1000);
  }, { once: true });
  // Some built-in PDF viewers do not forward a load event to the new window.
  window.setTimeout(startPrint, 1800);
  window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 5 * 60 * 1000);
  return true;
};

export const generateQuotationPDF = (quote, settings) => {
  const doc = new jsPDF();
  const primaryColor = [30, 58, 138]; // blue-900
  const secondaryColor = [71, 85, 105]; // slate-600
  const isGst = quote.isGst !== false && quote.taxType !== 'Non-GST';
  const isInterState = quote.isInterState || (quote.state && settings?.state && quote.state.toLowerCase() !== settings.state.toLowerCase());

  // 1. Header & Branding Banner
  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 27, 210, 1, 'F');

  doc.addImage(harixLogoDataUrl, 'PNG', 14, 5, 18, 18);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(settings?.companyName || 'Harix Tech Solutions Pvt. Ltd.', 36, 13);
  doc.setTextColor(219, 234, 254);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(settings?.tagline || 'Enterprise Software Engineering & 360 Cloud Ecosystem', 36, 19);

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(isGst ? 'TAX QUOTATION & PROPOSAL' : 'COMMERCIAL PROPOSAL / BILL OF SUPPLY', 196, 15, { align: 'right' });
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(isGst ? 'Original for Recipient' : 'Non-GST / Bill of Supply', 196, 21, { align: 'right' });

  // 2. Company Details (Left)
  doc.setTextColor(...secondaryColor);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('ISSUED BY:', 14, 35);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(settings?.companyName || 'Harix Tech Solutions Pvt. Ltd.', 14, 41);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(settings?.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045', 14, 46, { maxWidth: 85 });
  doc.text(`Phone: ${settings?.phone || '+91 98400 12345'} | Email: ${settings?.email || 'contact@harixtech.com'}`, 14, 57);
  doc.text(`Website: ${settings?.website || 'https://harixtech.com'} | GSTIN: ${settings?.gstin || '33AABCH1234F1Z5'}`, 14, 62);

  // Proposal Meta Box (Right)
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(120, 32, 76, 33, 2, 2, 'F');

  doc.setTextColor(...primaryColor);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Proposal #: ${quote.quotationNo || quote.quoteNo || 'HTS-QT-2026-001'}`, 124, 39);

  doc.setTextColor(...secondaryColor);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date of Issue: ${quote.date || new Date().toISOString().split('T')[0]}`, 124, 45);
  doc.text(`Proposal Validity: ${quote.validUntil || '30 Calendar Days'}`, 124, 51);
  doc.text(`Tax Scheme: ${isGst ? 'GST Registered (18% IT Rate)' : 'Non-GST / Bill of Supply'}`, 124, 57);

  // Client Bill-To
  doc.setTextColor(...secondaryColor);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('PROPOSAL PREPARED FOR:', 14, 71);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(quote.companyName || 'Valued Enterprise Client', 14, 77);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Contact: ${quote.customerName || quote.clientName || 'Authorized Representative'} | Phone: ${quote.phone || '-'}`, 14, 82);
  doc.text(`Location: ${quote.district || 'Chennai'}, ${quote.state || 'Tamil Nadu'} | Email: ${quote.email || '-'}`, 14, 87);

  // 3. Line Items Table
  const tableRows = (quote.items || []).map((item, index) => [
    index + 1,
    item.sac || item.hsn || (index === 0 ? '998314' : '998713'),
    item.description,
    item.quantity || item.qty || 1,
    `Rs. ${(item.unitPrice || item.rate || 0).toLocaleString('en-IN')}`,
    `Rs. ${(item.totalPrice || item.amount || 0).toLocaleString('en-IN')}`,
  ]);

  autoTable(doc, {
    startY: 92,
    head: [['#', 'SAC/HSN', 'Scope of Deliverables & Specifications', 'Qty', 'Unit Price', 'Taxable Val (INR)']],
    body: tableRows.length > 0 ? tableRows : [[1, '998314', 'Enterprise Software Suite Deployment', 1, `Rs. ${(quote.subTotal || quote.subtotal || 0).toLocaleString('en-IN')}`, `Rs. ${(quote.subTotal || quote.subtotal || 0).toLocaleString('en-IN')}`]],
    theme: 'grid',
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 18, halign: 'center' },
      2: { cellWidth: 94 },
      3: { cellWidth: 12, halign: 'center' },
      4: { cellWidth: 28, halign: 'right' },
      5: { cellWidth: 30, halign: 'right' },
    },
  });

  let currentY = doc.lastAutoTable?.finalY || 135;

  // 4. GST HSN/SAC Breakdown Table if GST
  const taxableVal = quote.subTotal || quote.subtotal || 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
  let totalTax = 0;
  let grandTotal = taxableVal;

  if (isGst) {
    if (isInterState) {
      igstAmount = Math.round((taxableVal * 18) / 100);
      totalTax = igstAmount;
    } else {
      cgstAmount = Math.round((taxableVal * 9) / 100);
      sgstAmount = Math.round((taxableVal * 9) / 100);
      totalTax = cgstAmount + sgstAmount;
    }
    grandTotal = taxableVal + totalTax;

    const gstRows = isInterState ? [
      ['998314', `Rs. ${taxableVal.toLocaleString('en-IN')}`, '18%', `Rs. ${igstAmount.toLocaleString('en-IN')}`, `Rs. ${igstAmount.toLocaleString('en-IN')}`]
    ] : [
      ['998314', `Rs. ${taxableVal.toLocaleString('en-IN')}`, '9%', `Rs. ${cgstAmount.toLocaleString('en-IN')}`, '9%', `Rs. ${sgstAmount.toLocaleString('en-IN')}`, `Rs. ${totalTax.toLocaleString('en-IN')}`]
    ];

    autoTable(doc, {
      startY: currentY + 3,
      head: isInterState 
        ? [['HSN/SAC', 'Taxable Value', 'IGST Rate', 'IGST Amount', 'Total Tax']]
        : [['HSN/SAC', 'Taxable Value', 'CGST %', 'CGST Amount', 'SGST %', 'SGST Amount', 'Total Tax']],
      body: gstRows,
      theme: 'grid',
      headStyles: {
        fillColor: [71, 85, 105],
        textColor: [255, 255, 255],
        fontSize: 7,
        halign: 'center'
      },
      bodyStyles: {
        fontSize: 7,
        halign: 'center'
      }
    });

    currentY = doc.lastAutoTable?.finalY || (currentY + 20);
  } else {
    // Non-GST Declaration
    doc.setFillColor(254, 243, 199);
    doc.roundedRect(14, currentY + 3, 182, 9, 1.5, 1.5, 'F');
    doc.setTextColor(146, 64, 14);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Bill of Supply / Commercial Proposal: Net rate quote without GST tax component as per applicable scheme.', 18, currentY + 9);
    currentY += 15;
  }

  // 5. Totals Calculation Box & Amount in Words
  const summaryX = 115;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(summaryX, currentY + 2, 81, isGst ? 36 : 24, 2, 2, 'F');

  doc.setFontSize(7.5);
  doc.setTextColor(...secondaryColor);
  doc.text('Taxable Subtotal:', summaryX + 4, currentY + 9);
  doc.text(`Rs. ${taxableVal.toLocaleString('en-IN')}`, 192, currentY + 9, { align: 'right' });

  if (isGst) {
    if (isInterState) {
      doc.text('IGST (18% Inter-state):', summaryX + 4, currentY + 16);
      doc.text(`Rs. ${igstAmount.toLocaleString('en-IN')}`, 192, currentY + 16, { align: 'right' });
    } else {
      doc.text('CGST (9% Central):', summaryX + 4, currentY + 16);
      doc.text(`Rs. ${cgstAmount.toLocaleString('en-IN')}`, 192, currentY + 16, { align: 'right' });
      doc.text('SGST (9% Tamil Nadu):', summaryX + 4, currentY + 22);
      doc.text(`Rs. ${sgstAmount.toLocaleString('en-IN')}`, 192, currentY + 22, { align: 'right' });
    }
  }

  doc.setFontSize(9.5);
  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  const grandY = isGst ? (currentY + 32) : (currentY + 19);
  doc.text('Grand Total:', summaryX + 4, grandY);
  doc.text(`Rs. ${grandTotal.toLocaleString('en-IN')}`, 192, grandY, { align: 'right' });

  // Amount in Words Box (Left of Summary Box)
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, currentY + 2, 96, isGst ? 36 : 24, 2, 2, 'F');
  doc.setFontSize(7);
  doc.setTextColor(...secondaryColor);
  doc.setFont('helvetica', 'bold');
  doc.text('AMOUNT IN WORDS (INR):', 18, currentY + 8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(7.5);
  doc.text(numberToWords(grandTotal), 18, currentY + 14, { maxWidth: 88, lineHeightFactor: 1.3 });

  currentY += isGst ? 42 : 30;

  // 6. Dynamic Terms & Conditions from Settings
  const dynamicTerms = settings?.quotationTerms || `1. Commercial Validity: 30 Calendar Days from date of issuance.
2. Milestone Schedule: 40% Advance on PO signoff, 40% on UAT milestone, 20% on final Go-Live.
3. 1 Year Platinum AMC included with 24x7 SLA support, emergency patch updates & cloud backup.`;

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...secondaryColor);
  doc.text('TERMS & CONDITIONS (FROM SETTINGS):', 14, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(51, 65, 85);
  doc.text(dynamicTerms, 14, currentY + 5, { maxWidth: 182, lineHeightFactor: 1.3 });

  // 7. Official Bank Remittance Box
  const bankY = currentY + 25;
  doc.setFillColor(240, 253, 244);
  doc.roundedRect(14, bankY, 182, 16, 2, 2, 'F');
  doc.setTextColor(22, 101, 52);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('OFFICIAL BANK REMITTANCE PARTICULARS:', 18, bankY + 5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Bank: ${settings?.bankName || 'HDFC Bank Ltd'} | Beneficiary: ${settings?.accountName || settings?.companyName || 'Harix Tech Solutions Private Limited'} | A/c No: ${settings?.accountNumber || settings?.accountNo || '50200088991122'}`, 18, bankY + 10);
  doc.text(`IFSC: ${settings?.ifscCode || 'HDFC0001234'} | Branch: ${settings?.branch || 'OMR IT Corridor, Chennai'} | Corporate UPI: ${settings?.upiId || 'harixtech@hdfcbank'}`, 18, bankY + 14);

  // Footer Note
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Digitally generated by ${settings?.companyName || 'Harix Tech Solutions'} CRM System • This is a computer-generated document requiring no physical signature.`, 105, 288, { align: 'center' });

  doc.save(`${quote.quotationNo || quote.quoteNo || 'Quotation'}.pdf`);
};

export const generateQuotePDF = generateQuotationPDF;

export const generateInvoicePDF = (invoice, settings, { print = false } = {}) => {
  const doc = new jsPDF();
  const primaryColor = [30, 58, 138];
  const secondaryColor = [71, 85, 105];
  const isGst = invoice.isGst !== false && invoice.taxType !== 'Non-GST';
  const isInterState = invoice.isInterState || (invoice.state && settings?.state && invoice.state.toLowerCase() !== settings.state.toLowerCase());

  // 1. Branded invoice letterhead, matching the quotation PDF.
  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 27.35, 210, 0.4, 'F');

  // The source logo has dark lettering, so give it a clean white tile on the navy header.
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(13, 3, 24, 23, 1.5, 1.5, 'F');
  doc.addImage(harixLogoDataUrl, 'PNG', 14.5, 4.5, 21, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(settings?.companyName || 'Harix Tech Solutions Pvt. Ltd.', 41, 13, { maxWidth: 103 });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(219, 234, 254);
  doc.text(settings?.tagline || 'Enterprise Software Engineering & 360 Cloud Ecosystem', 41, 19, { maxWidth: 103 });

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(isGst ? 'TAX INVOICE' : 'BILL OF SUPPLY', 196, 15, { align: 'right' });
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(219, 234, 254);
  doc.text(isGst ? 'Original for Recipient (Rule 46)' : 'Non-GST / Bill of Supply', 196, 21, { align: 'right' });

  // 2. Issuer Details
  doc.setTextColor(...secondaryColor);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('ISSUED BY:', 14, 35);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(settings?.companyName || 'Harix Tech Solutions Pvt. Ltd.', 14, 41);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(settings?.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045', 14, 46, { maxWidth: 85 });
  doc.text(`Phone: ${settings?.phone || '+91 98400 12345'} | Email: ${settings?.email || 'billing@harixtech.com'}`, 14, 57);
  doc.text(`GSTIN: ${settings?.gstin || '33AABCH1234F1Z5'} | State: ${settings?.state || 'Tamil Nadu'} (${settings?.stateCode || '33'})`, 14, 62);

  // Meta Box (Right)
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(120, 32, 76, 33, 2, 2, 'F');

  doc.setTextColor(...primaryColor);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Invoice #: ${invoice.invoiceNo || 'HTS-INV-2026-001'}`, 124, 39);

  doc.setTextColor(...secondaryColor);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Invoice Date: ${invoice.date || new Date().toISOString().split('T')[0]}`, 124, 45);
  doc.text(`Payment Due: ${invoice.dueDate || '15 Days from Invoice'}`, 124, 51);
  doc.text(`Tax Scheme: ${isGst ? 'GST Registered (18% IT Rate)' : 'Bill of Supply (Composition)'}`, 124, 57);

  // Billed To
  doc.setTextColor(...secondaryColor);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('BILLED TO (BUYER):', 14, 71);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(invoice.companyName || 'Valued Client', 14, 77);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Attn: ${invoice.customerName || invoice.clientName || 'Authorized Signatory'} | Phone: ${invoice.phone || '-'}`, 14, 82);
  doc.text(`GSTIN: ${invoice.gstin || 'Unregistered'} | State: ${invoice.state || 'Tamil Nadu'}`, 14, 87);
  doc.text(`Deployment Branch: ${invoice.branchName || '-'}`, 14, 92);
  doc.text(`Payment: ${invoice.paymentMode || '-'} | Reference: ${invoice.paymentReference || '-'}`, 14, 97);

  // Items Table
  const items = (invoice.items || []).map((item, idx) => [
    idx + 1,
    item.sac || item.hsn || (idx === 0 ? '998314' : '998713'),
    item.description,
    item.quantity || item.qty || 1,
    `Rs. ${(item.unitPrice || item.rate || 0).toLocaleString('en-IN')}`,
    `Rs. ${(item.totalPrice || item.amount || 0).toLocaleString('en-IN')}`
  ]);

  autoTable(doc, {
    startY: 103,
    margin: { left: 14, right: 14 },
    tableWidth: 182,
    head: [['#', 'SAC/HSN', 'Scope of Deliverable / Item Description', 'Qty', 'Unit Rate', 'Taxable Val (INR)']],
    body: items.length > 0 ? items : [[1, '998314', 'Enterprise Software Suite Deployment', 1, `Rs. ${(invoice.totalAmount || 0).toLocaleString('en-IN')}`, `Rs. ${(invoice.totalAmount || 0).toLocaleString('en-IN')}`]],
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5, valign: 'middle' },
    styles: { font: 'helvetica', fontSize: 7.5, textColor: [30, 41, 59], cellPadding: 2.6, lineColor: [203, 213, 225], lineWidth: 0.2, overflow: 'linebreak', valign: 'middle' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 17, halign: 'center' },
      2: { cellWidth: 88, halign: 'left' },
      3: { cellWidth: 12, halign: 'center' },
      4: { cellWidth: 28, halign: 'right' },
      5: { cellWidth: 29, halign: 'right' }
    }
  });

  let currentY = doc.lastAutoTable?.finalY || 130;
  const taxableVal = invoice.taxableAmount ?? invoice.subtotal ?? invoice.subTotal ?? invoice.totalAmount ?? 0;
  let cgstAmount = Number(invoice.cgstAmount) || 0;
  let sgstAmount = Number(invoice.sgstAmount) || 0;
  let igstAmount = Number(invoice.igstAmount) || 0;
  let totalTax = Number(invoice.taxAmount) || 0;
  let grandTotal = Number(invoice.totalAmount) || Number(invoice.subtotal) || taxableVal;

  if (isGst) {
    if (invoice.taxAmount === undefined && isInterState) {
      igstAmount = Math.round((taxableVal * 18) / 100);
      totalTax = igstAmount;
    } else if (invoice.taxAmount === undefined) {
      cgstAmount = Math.round((taxableVal * 9) / 100);
      sgstAmount = Math.round((taxableVal * 9) / 100);
      totalTax = cgstAmount + sgstAmount;
    }
    grandTotal = Number(invoice.totalAmount) || (Number(invoice.subtotal || taxableVal) + totalTax);

    const gstRows = isInterState ? [
      ['998314', `Rs. ${taxableVal.toLocaleString('en-IN')}`, '18%', `Rs. ${igstAmount.toLocaleString('en-IN')}`, `Rs. ${igstAmount.toLocaleString('en-IN')}`]
    ] : [
      ['998314', `Rs. ${taxableVal.toLocaleString('en-IN')}`, '9%', `Rs. ${cgstAmount.toLocaleString('en-IN')}`, '9%', `Rs. ${sgstAmount.toLocaleString('en-IN')}`, `Rs. ${totalTax.toLocaleString('en-IN')}`]
    ];

    autoTable(doc, {
      startY: currentY + 3,
      head: isInterState 
        ? [['HSN/SAC', 'Taxable Value', 'IGST Rate', 'IGST Amount', 'Total Tax']]
        : [['HSN/SAC', 'Taxable Value', 'CGST %', 'CGST Amount', 'SGST %', 'SGST Amount', 'Total Tax']],
      body: gstRows,
      margin: { left: 14, right: 14 },
      tableWidth: 182,
      theme: 'grid',
      headStyles: { fillColor: [71, 85, 105], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7, halign: 'center', valign: 'middle' },
      styles: { font: 'helvetica', fontSize: 7, textColor: [51, 65, 85], cellPadding: 2.4, lineColor: [203, 213, 225], lineWidth: 0.2, valign: 'middle' },
      bodyStyles: { halign: 'center' }
    });

    currentY = doc.lastAutoTable?.finalY || (currentY + 20);
  } else {
    grandTotal = Number(invoice.totalAmount) || Number(invoice.subtotal) || taxableVal;
    doc.setFillColor(254, 243, 199);
    doc.roundedRect(14, currentY + 3, 182, 8, 1.5, 1.5, 'F');
    doc.setTextColor(146, 64, 14);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text('Bill of Supply: Composition / Non-GST Supply - Not eligible to collect tax from customer.', 18, currentY + 8);
    currentY += 14;
  }

  // Summary & Balance Due Box
  const summaryX = 115;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(summaryX, currentY + 2, 81, isGst ? 40 : 28, 2, 2, 'F');

  doc.setFontSize(7.5);
  doc.setTextColor(...secondaryColor);
  doc.text('Taxable Value:', summaryX + 4, currentY + 9);
  doc.text(`Rs. ${taxableVal.toLocaleString('en-IN')}`, 192, currentY + 9, { align: 'right' });

  if (isGst) {
    if (isInterState) {
      doc.text('IGST (18%):', summaryX + 4, currentY + 16);
      doc.text(`Rs. ${igstAmount.toLocaleString('en-IN')}`, 192, currentY + 16, { align: 'right' });
    } else {
      doc.text('CGST (9%):', summaryX + 4, currentY + 16);
      doc.text(`Rs. ${cgstAmount.toLocaleString('en-IN')}`, 192, currentY + 16, { align: 'right' });
      doc.text('SGST (9%):', summaryX + 4, currentY + 22);
      doc.text(`Rs. ${sgstAmount.toLocaleString('en-IN')}`, 192, currentY + 22, { align: 'right' });
    }
  }

  const grandOffset = isGst ? 29 : 16;
  doc.setFontSize(9);
  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.text('Grand Total:', summaryX + 4, currentY + grandOffset);
  doc.text(`Rs. ${grandTotal.toLocaleString('en-IN')}`, 192, currentY + grandOffset, { align: 'right' });

  const paidAmount = invoice.paidAmount || 0;
  const balanceDue = Math.max(0, grandTotal - paidAmount);
  doc.setFontSize(8);
  doc.setTextColor(225, 29, 72);
  doc.text('Balance Due:', summaryX + 4, currentY + grandOffset + 7);
  doc.text(`Rs. ${balanceDue.toLocaleString('en-IN')}`, 192, currentY + grandOffset + 7, { align: 'right' });

  // Amount in Words
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, currentY + 2, 96, isGst ? 40 : 28, 2, 2, 'F');
  doc.setFontSize(7);
  doc.setTextColor(...secondaryColor);
  doc.setFont('helvetica', 'bold');
  doc.text('AMOUNT IN WORDS (INR):', 18, currentY + 8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(7.5);
  doc.text(numberToWords(grandTotal), 18, currentY + 14, { maxWidth: 88, lineHeightFactor: 1.3 });

  currentY += isGst ? 46 : 34;

  // Dynamic Invoice Terms from Settings
  const dynamicInvoiceTerms = invoice.paymentTerms || settings?.invoiceTerms || `1. Payment Due within 15 calendar days from invoice date.
2. Mode of Payment: Direct NEFT / RTGS transfer to company bank account.
3. 18% p.a. interest applicable on delayed payments.`;

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...secondaryColor);
  doc.text('INVOICE PAYMENT TERMS & REMITTANCE (FROM SETTINGS):', 14, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(51, 65, 85);
  doc.text(dynamicInvoiceTerms, 14, currentY + 5, { maxWidth: 182, lineHeightFactor: 1.3 });

  // Bank Particulars
  const bankY = currentY + 25;
  doc.setFillColor(240, 253, 244);
  doc.roundedRect(14, bankY, 182, 16, 2, 2, 'F');
  doc.setTextColor(22, 101, 52);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('OFFICIAL BANK REMITTANCE PARTICULARS:', 18, bankY + 5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Bank: ${settings?.bankName || 'HDFC Bank Ltd'} | Beneficiary: ${settings?.accountName || settings?.companyName || 'Harix Tech Solutions Private Limited'} | A/c No: ${settings?.accountNumber || settings?.accountNo || '50200088991122'}`, 18, bankY + 10);
  doc.text(`IFSC: ${settings?.ifscCode || 'HDFC0001234'} | Branch: ${settings?.branch || 'OMR IT Corridor, Chennai'} | Corporate UPI: ${settings?.upiId || 'harixtech@hdfcbank'}`, 18, bankY + 14);

  // Footer Note
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Digitally generated by ${settings?.companyName || 'Harix Tech Solutions'} CRM System • Subject to Chennai Jurisdiction.`, 105, 288, { align: 'center' });

  const filename = `${invoice.invoiceNo || 'Tax-Invoice'}.pdf`;
  if (print) return printPdfDocument(doc, filename);
  doc.save(filename);
  return true;
};

export const generateReceiptPDF = (receipt, settings) => {
  const doc = new jsPDF();
  const navy = [10, 37, 82];
  const blue = [11, 99, 214];
  const orange = [245, 125, 0];
  const slate = [71, 85, 105];
  const money = value => `Rs. ${(Number(value) || 0).toLocaleString('en-IN')}`;
  const companyName = settings?.companyName || 'Harix Tech Solutions Pvt. Ltd.';
  const invoiceBefore = Math.max(0, Number(receipt.invoiceOutstanding ?? receipt.appliedToInvoice) || 0);
  const amcBefore = Math.max(0, Number(receipt.amcOutstanding ?? receipt.appliedToAmc) || 0);
  const advanceBefore = Math.max(0, Number(receipt.advanceBalanceBefore) || 0);

  // Clean letterhead matching the quotation PDF: white page, logo asset, navy and orange accents.
  doc.addImage(harixLogoDataUrl, 'PNG', 14, 7, 22, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...navy);
  doc.text(companyName, 41, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...slate);
  doc.text(settings?.tagline || 'Enterprise Software Engineering & 360 Cloud Ecosystem', 41, 16);
  doc.text(settings?.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045', 41, 21, { maxWidth: 91 });
  doc.setFontSize(6.5);
  doc.text(`GSTIN: ${settings?.gstin || '33AABCH1234F1Z5'}`, 41, 26, { maxWidth: 91 });
  doc.text(`Phone: ${settings?.phone || '+91 98400 12345'}  |  Email: ${settings?.email || 'contact@harixtech.com'}`, 41, 31, { maxWidth: 91 });
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(138, 6, 58, 27, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...navy);
  doc.text('PAYMENT RECEIPT', 167, 12, { align: 'center' });
  doc.setFontSize(7);
  doc.setTextColor(...blue);
  doc.text(String(receipt.receiptNo || '-'), 167, 19, { align: 'center', maxWidth: 53 });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...slate);
  doc.setFontSize(7);
  doc.text(`Date: ${receipt.date || '-'}`, 167, 27, { align: 'center' });
  doc.setDrawColor(...orange);
  doc.setLineWidth(0.55);
  doc.line(14, 36, 196, 36);

  // Customer details in a compact, invoice-style information panel.
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 42, 182, 27, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...blue);
  doc.text('RECEIVED WITH THANKS FROM', 19, 48);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(String(receipt.companyName || receipt.customerName || 'Customer'), 19, 55, { maxWidth: 170 });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...slate);
  const customerLine = [receipt.customerName ? `Contact: ${receipt.customerName}` : '', receipt.phone || '', receipt.email || ''].filter(Boolean).join('  |  ');
  if (customerLine) doc.text(customerLine, 19, 63, { maxWidth: 170 });

  // Payment method and reference in a compact document-style information band.
  doc.setFillColor(255, 247, 237);
  doc.roundedRect(14, 74, 182, 22, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...slate);
  doc.text('PAYMENT MODE', 19, 81);
  doc.text('REFERENCE / UTR', 79, 81);
  doc.text('SETTLEMENT HEAD', 143, 81);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(String(receipt.mode || 'Bank Transfer / NEFT'), 19, 89, { maxWidth: 56 });
  doc.text(String(receipt.referenceNo || '-'), 79, 89, { maxWidth: 59 });
  doc.text(String(receipt.settlementCategory || 'Invoice + AMC Dues'), 143, 89, { maxWidth: 49 });

  // Full-width allocation table: due before, allocation from this receipt, and due after.
  const allocationRows = [
    ['Invoice balance', money(invoiceBefore), money(receipt.appliedToInvoice), money(Math.max(0, invoiceBefore - (Number(receipt.appliedToInvoice) || 0)))],
    ['AMC balance', money(amcBefore), money(receipt.appliedToAmc), money(Math.max(0, amcBefore - (Number(receipt.appliedToAmc) || 0)))],
    ['Advance credit', money(advanceBefore), money(receipt.advanceAmount), money(advanceBefore + (Number(receipt.advanceAmount) || 0))]
  ];
  autoTable(doc, {
    startY: 103,
    margin: { left: 14, right: 14 },
    tableWidth: 182,
    head: [['Payment Allocation', 'Balance Before', 'Received / Applied', 'Balance After']],
    body: allocationRows,
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'left' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    styles: { font: 'helvetica', fontSize: 8, textColor: [51, 65, 85], cellPadding: 4, lineColor: [226, 232, 240], lineWidth: 0.2, overflow: 'linebreak' },
    columnStyles: {
      0: { cellWidth: 48, fontStyle: 'bold' },
      1: { cellWidth: 43, halign: 'right' },
      2: { cellWidth: 46, halign: 'right' },
      3: { cellWidth: 45, halign: 'right' }
    }
  });

  const finalY = doc.lastAutoTable?.finalY || 140;
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(14, finalY + 8, 182, 29, 2, 2, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...slate);
  doc.text('AMOUNT RECEIVED', 19, finalY + 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...navy);
  doc.text(money(receipt.amount), 19, finalY + 27);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...slate);
  doc.text('OUTSTANDING AFTER PAYMENT', 120, finalY + 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...blue);
  doc.text(money(receipt.remainingBalance), 120, finalY + 27);

  const words = numberToWords(receipt.amount);
  const wordsLines = doc.splitTextToSize(words, 165);
  const wordsBoxY = finalY + 43;
  const wordsBoxHeight = Math.max(15, 8 + wordsLines.length * 4);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, wordsBoxY, 182, wordsBoxHeight, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...slate);
  doc.text('AMOUNT IN WORDS', 19, wordsBoxY + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...navy);
  doc.text(wordsLines, 19, wordsBoxY + 11);

  const notesLines = receipt.notes ? doc.splitTextToSize(String(receipt.notes), 112) : [];
  const notesY = wordsBoxY + wordsBoxHeight + 5;
  const notesBoxHeight = notesLines.length ? Math.max(15, 8 + notesLines.length * 4) : 15;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...slate);
  doc.text('NOTES', 19, notesY + 5);
  if (notesLines.length) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(notesLines, 19, notesY + 11);
  }
  const signatureY = notesY + Math.max(notesBoxHeight, 15) - 2;
  doc.setDrawColor(203, 213, 225);
  doc.line(145, signatureY, 196, signatureY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...navy);
  doc.text('Authorized Signatory', 170.5, signatureY + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...slate);
  doc.text(companyName, 170.5, signatureY + 10, { align: 'center', maxWidth: 55 });

  doc.setDrawColor(...orange);
  doc.setLineWidth(0.7);
  doc.line(14, 282, 196, 282);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...slate);
  doc.text('Thank you for your payment. This is a computer-generated receipt.', 105, 288, { align: 'center' });

  doc.save(`${receipt.receiptNo || 'Payment-Receipt'}.pdf`);
};

// --- Employee HRMS Documents ---

const addStaffDocumentLetterhead = (doc, title, settings = {}) => {
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, 210, 49, 'F');
  doc.setTextColor(11, 99, 214);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  const harixWidth = doc.getTextWidth('HARIX');
  const solutionsWidth = doc.getTextWidth('TECH SOLUTIONS');
  const brandStartX = 105 - (harixWidth + 3 + solutionsWidth) / 2;
  doc.text('HARIX', brandStartX, 16);
  doc.setTextColor(245, 125, 0);
  doc.text('TECH SOLUTIONS', brandStartX + harixWidth + 3, 16);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(settings.companyName || 'Harix Tech Solutions Pvt. Ltd.', 105, 22, { align: 'center', maxWidth: 130 });
  doc.setFontSize(7);
  doc.text(settings.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045', 105, 27, { align: 'center', maxWidth: 130 });
  const logo = settings.companyLogo || harixLogoDataUrl;
  try {
    const format = logo.startsWith('data:image/jpeg') || logo.startsWith('data:image/jpg') ? 'JPEG' : 'PNG';
    const imageInfo = doc.getImageProperties(logo);
    const scale = Math.min(30 / imageInfo.width, 30 / imageInfo.height);
    const width = imageInfo.width * scale;
    const height = imageInfo.height * scale;
    doc.addImage(logo, format, 184 - width / 2, 24 - height / 2, width, height);
  } catch {
    doc.addImage(harixLogoDataUrl, 'PNG', 169, 9, 30, 30);
  }
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, 105, 43, { align: 'center' });
  doc.setFontSize(7);
  doc.setTextColor(11, 99, 214);
  doc.text('HUMAN RESOURCES & TALENT DIVISION', 105, 47, { align: 'center' });
};

const addEditableStaffDocumentText = (doc, content, settings, documentTitle) => {
  let y = 58;
  const blocks = content.split(/\n\s*\n/).map(block => block.trim()).filter(Boolean);
  const startContinuationPage = () => {
    doc.addPage();
    addStaffDocumentLetterhead(doc, documentTitle + ' - CONTINUED', settings);
    y = 58;
  };

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block === '[[COMPANY_SIGNATURE]]') {
      if (y + 25 > 276) startContinuationPage();
      doc.addImage(companySignatureDataUrl, 'PNG', 14, y, 31, 17);
      y += 20;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Signature', 14, y);
      y += 8;
      continue;
    }

    const isReferenceBlock = /^(Ref:|Certificate Ref:)/.test(block) && /\n(?:Date:|Date of Issue:)/.test(block);
    if (isReferenceBlock) {
      if (y + 10 > 276) startContinuationPage();
      const [reference, date] = block.split('\n');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(0, 0, 0);
      doc.text(reference, 14, y, { maxWidth: 110 });
      doc.text(date, 196, y, { align: 'right', maxWidth: 78 });
      y += 10;
      continue;
    }

    const isHeading = /^\d+\.\s/.test(block) || /^(EMPLOYEE ACCEPTANCE|FORMAL APPOINTMENT LETTER|Accepted & Agreed By:?)$/.test(block);
    const isLabel = /^(To:|Subject:|For |Authorized Signatory|Name:|Designation:|Employee Name:|Signature:)/.test(block);
    const fontSize = isHeading ? 10 : 9;
    doc.setFont('helvetica', isHeading || isLabel ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(isHeading || isLabel ? 15 : 51, isHeading || isLabel ? 23 : 65, isHeading || isLabel ? 42 : 85);
    const lines = doc.splitTextToSize(block, 182);
    const lineHeight = fontSize * 0.58;
    const blockHeight = lines.length * lineHeight + (isHeading ? 2 : 5);
    if (y + blockHeight > 276) startContinuationPage();
    doc.text(lines, 14, y, { lineHeightFactor: 1.45 });
    y += blockHeight;
  }
};

export const generateOfferLetterPDF = (employee, settings = {}, customContent = '') => {
  const doc = new jsPDF();
  const staffName = employee.name || 'Employee';
  const designation = employee.designation || 'Staff Member';
  const department = employee.department || 'General';
  const joiningDate = employee.dateOfJoining || employee.joinDate || 'As agreed';
  const monthlySalary = Number(employee.basicSalary || employee.salary || 0);
  const annualSalary = monthlySalary * 12;
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  let y = 58;

  const newContinuationPage = () => {
    doc.addPage();
    y = 20;
  };
  const writeParagraph = (text, { bold = false, size = 9, color = [51, 65, 85], gap = 3 } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, 182);
    const lineHeight = size * 0.6;
    const height = lines.length * lineHeight + gap;
    if (y + height > 276) newContinuationPage();
    doc.text(lines, 14, y, { lineHeightFactor: 1.5 });
    y += height;
  };
  const section = (number, title, text) => {
    writeParagraph(number + '. ' + title, { bold: true, size: 10, color: [0, 0, 0], gap: 1 });
    writeParagraph(text, { size: 9, gap: 4 });
  };

  addStaffDocumentLetterhead(doc, 'OFFER LETTER', settings);
  if (customContent.trim()) {
    const contentBlocks = customContent.split(/\n\s*\n/).map(block => block.trim()).filter(Boolean);
    for (let index = 0; index < contentBlocks.length; index += 1) {
      const block = contentBlocks[index];
      if (/^Place:/.test(block) && /^Ref:/.test(contentBlocks[index + 1] || '')) {
        const placeLines = doc.splitTextToSize(block, 92);
        const referenceLines = doc.splitTextToSize(contentBlocks[index + 1], 78);
        const rowHeight = Math.max(placeLines.length, referenceLines.length) * 4.5 + 3;
        if (y + rowHeight > 276) newContinuationPage();
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
        doc.text(placeLines, 14, y, { lineHeightFactor: 1.25 });
        doc.text(referenceLines, 196, y, { align: 'right', lineHeightFactor: 1.25 });
        y += rowHeight;
        index += 1;
        continue;
      }
      if (block === '[[COMPANY_SIGNATURE]]') {
        if (y + 24 > 276) newContinuationPage();
        doc.addImage(companySignatureDataUrl, 'PNG', 14, y, 31, 17);
        y += 20;
        writeParagraph('Signature', { size: 8, color: [100, 116, 139] });
        continue;
      }
      const isHeading = /^\d+\.\s/.test(block);
      const isAddressLine = /^(Place:|Email:|Ref:|Date:|To:|Subject:|Dear |For |Authorized Signatory|Name:|Designation:|Employee Name:|Signature:)/.test(block);
      writeParagraph(block, {
        bold: isHeading || isAddressLine,
        size: isHeading || block === 'EMPLOYEE ACCEPTANCE' || /^Subject:/.test(block) ? 10 : 9,
        color: isHeading || isAddressLine ? [0, 0, 0] : [51, 65, 85],
        gap: isHeading ? 1 : 3
      });
    }
    doc.save('Offer_Letter_' + staffName.replace(/\s+/g, '_') + '.pdf');
    return;
  } else {
  writeParagraph('Place: ' + (settings.offerLetterPlace || 'Ramanathapuram') + '\nEmail: ' + (settings.offerLetterEmail || 'mdharixtechsolutions@gmail.com'), { size: 8.5, color: [71, 85, 105] });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Ref: HTS/HR/OFFER/' + (employee.empCode || employee.employeeId || 'EMP-101'), 14, y);
  doc.text('Date: ' + today, 196, y, { align: 'right' });
  y += 9;
  writeParagraph('To: Mr. ' + staffName, { bold: true, size: 9 });
  writeParagraph('Subject: Offer of Employment - ' + designation, { bold: true, size: 10, color: [15, 23, 42] });
  writeParagraph('Dear ' + staffName + ',', { bold: true, size: 9 });
  writeParagraph('We are pleased to offer you the position of ' + designation + ' at ' + (settings.companyName || 'Harix Tech Solutions') + '. We are delighted to welcome you to our organization and look forward to your technical expertise, dedication, and contribution to our company\'s growth.');
  writeParagraph('You are being appointed as a ' + designation + ' in the ' + department + ' Department at ' + (settings.companyName || 'Harix Tech Solutions') + ' on a full-time basis, effective from ' + joiningDate + '. Your monthly salary will be Rs. ' + monthlySalary.toLocaleString('en-IN') + ' (' + numberToWords(monthlySalary) + '), equivalent to an annual salary of Rs. ' + annualSalary.toLocaleString('en-IN') + ' (' + numberToWords(annualSalary) + '). You will be subject to a probation period of three months from your date of joining. Your place of work will be our office at ' + (settings.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045') + '.');

  section(1, 'Roles and Responsibilities', 'As a ' + designation + ', your responsibilities will include:\n- Developing and maintaining applications using the technologies required for your role.\n- Building responsive, user-friendly interfaces and integrating services and APIs.\n- Managing databases and backend services, and resolving technical issues.\n- Collaborating with the team to deliver projects on time and maintaining clean, documented code.');
  section(2, 'Probation Period', 'You will be on a probation period of three months from your date of joining. During this period, your skills, work performance, discipline, and overall contribution will be evaluated by management. Confirmation will be communicated upon successful completion of probation.');
  section(3, 'Working Hours and Attendance', 'You are expected to follow the working hours, attendance procedures, weekly holidays, and leave policies established by the company. Any changes to your working schedule will be communicated by management.');
  section(4, 'Confidentiality and Data Protection', 'You must maintain strict confidentiality regarding all company information, client details, source code, project files, database credentials, business information, and other confidential materials. You shall not disclose or share such information with unauthorized persons during or after your employment.');
  section(5, 'Company Policies and Professional Conduct', 'You are expected to maintain professional conduct, punctuality, discipline, and teamwork throughout your employment. You must comply with company rules, policies, security guidelines, and instructions issued by management.');
  section(6, 'Notice Period', 'Either party shall provide two months (60 days) written notice before termination of employment or resignation. Any waiver or adjustment of the notice period, including salary in lieu of notice, shall be subject to mutual agreement, company policy, and applicable laws.');
  section(7, 'Company Property', 'All company-provided equipment, documents, access credentials, software, and other assets must be used responsibly and returned to the company upon resignation or termination of employment.');
  section(8, 'Acceptance of Offer', 'Please sign and return a copy of this offer letter as confirmation of your acceptance of the position and the terms and conditions mentioned above.');
  writeParagraph('We welcome you to ' + (settings.companyName || 'Harix Tech Solutions') + ' and wish you a successful, productive, and rewarding career with us. We look forward to having you as part of our team.');
  }

  if (y + 112 > 276) newContinuationPage();
  doc.setDrawColor(203, 213, 225);
  doc.line(14, y, 196, y);
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('For ' + (settings.companyName || 'HARIX TECH SOLUTIONS'), 14, y);
  y += 6;
  doc.text('Authorized Signatory', 14, y);
  y += 3;
  doc.addImage(companySignatureDataUrl, 'PNG', 14, y, 31, 17);
  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Name: Tamilarasi Nagarajan', 14, y);
  doc.text('Designation: Managing Director', 14, y + 5);
  doc.text('Signature', 14, y + 10);
  y += 21;
  doc.setDrawColor(148, 163, 184);
  doc.line(14, y, 196, y);
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('EMPLOYEE ACCEPTANCE', 14, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const acceptance = doc.splitTextToSize('I, Mr. ' + staffName + ', hereby accept the offer of employment as ' + designation + ' at ' + (settings.companyName || 'Harix Tech Solutions') + '. I have read, understood, and agree to the terms and conditions mentioned in this offer letter.', 182);
  doc.text(acceptance, 14, y, { lineHeightFactor: 1.3 });
  y += acceptance.length * 4.2 + 6;
  doc.setFont('helvetica', 'bold');
  doc.text('Employee Name: Mr. ' + staffName, 14, y);
  y += 12;
  doc.setFont('helvetica', 'normal');
  doc.text('Signature: __________________________', 14, y);
  doc.text('Date: __________________________', 125, y);

  doc.save('Offer_Letter_' + staffName.replace(/\s+/g, '_') + '.pdf');
};

export const generateAppointmentLetterPDF = (employee, settings, customContent = '') => {
  const doc = new jsPDF();
  const primaryColor = [15, 23, 42]; // slate-900

  addStaffDocumentLetterhead(doc, 'APPOINTMENT LETTER', settings);

  if (customContent.trim()) {
    addEditableStaffDocumentText(doc, customContent, settings, 'APPOINTMENT LETTER');
    doc.save(`Appointment_Letter_${(employee.name || 'Employee').replace(/\s+/g, '_')}.pdf`);
    return;
  }

  const todayStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`Ref: HTS/HR/APPT/${employee.empCode || employee.employeeId || 'EMP-101'}`, 14, 58);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${todayStr}`, 150, 58);

  doc.setFont('helvetica', 'bold');
  doc.text(`To,`, 14, 68);
  doc.setFontSize(11);
  doc.text(`${employee.name} (Employee Code: ${employee.empCode || employee.employeeId || 'HTS-EMP'})`, 14, 74);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Department: ${employee.department || 'Engineering'} | Designation: ${employee.designation || 'Software Engineer'}`, 14, 80);

  doc.setFont('helvetica', 'bold');
  doc.text(`SUBJECT: APPOINTMENT CONFIRMATION AS ${employee.designation?.toUpperCase() || 'STAFF'}`, 14, 91);

  doc.setFont('helvetica', 'normal');
  const bodyText = `We take immense pleasure in appointing you as ${employee.designation || 'Staff'} at Harix Tech Solutions Pvt. Ltd., effective from your joining date of ${employee.dateOfJoining || employee.joinDate || '01-Aug-2026'}.\n\nTerms and Conditions of Employment:\n1. Role & Responsibilities: You will report to the Engineering & Project Lead and diligently fulfill all duties outlined in the job description.\n2. Probation & Confirmation: You will be on probation for a period of three (3) months, upon successful completion of which your service will be formally regularized.\n3. Compensation: You will receive an aggregate salary of Rs. ${Number(employee.basicSalary || employee.salary || 45000).toLocaleString('en-IN')} per month subject to statutory tax deductions and PF compliance.\n4. Screen Access & Confidentiality: As part of the technical staff, you are assigned role-based permissions to company ERP/CRM modules. You agree to adhere strictly to non-disclosure and intellectual property protection standards.\n5. Termination & Notice Period: Either party may terminate this agreement by providing thirty (30) days written notice or equivalent salary in lieu thereof.`;

  doc.text(bodyText, 14, 99, { maxWidth: 182, lineHeightFactor: 1.35 });

  const endY = 220;
  doc.setFont('helvetica', 'bold');
  doc.text('For Harix Tech Solutions Pvt. Ltd.', 14, endY);
  doc.addImage(companySignatureDataUrl, 'PNG', 14, endY + 2, 31, 17);
  doc.setFont('helvetica', 'normal');
  doc.text('Authorized Signatory', 14, endY + 24);
  doc.text('Name: Tamilarasi Nagarajan', 14, endY + 30);
  doc.text('Designation: Managing Director', 14, endY + 36);

  doc.setFont('helvetica', 'bold');
  doc.text('Accepted & Agreed:', 130, endY);
  doc.setFont('helvetica', 'normal');
  doc.text(`${employee.name}`, 130, endY + 7);

  doc.save(`Appointment_Letter_${(employee.name || 'Employee').replace(/\s+/g, '_')}.pdf`);
};

export const generateExperienceCertificatePDF = (employee, settings, customContent = '') => {
  const doc = new jsPDF();

  addStaffDocumentLetterhead(doc, 'EXPERIENCE CERTIFICATE', settings);

  if (customContent.trim()) {
    addEditableStaffDocumentText(doc, customContent, settings, 'EXPERIENCE CERTIFICATE');
    doc.save(`Experience_Certificate_${(employee.name || 'Employee').replace(/\s+/g, '_')}.pdf`);
    return;
  }

  // Certificate salutation
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  const todayStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 0, 0);
  doc.text(`Certificate Ref: HTS/EXP/2026/${employee.empCode || employee.employeeId || '101'}`, 14, 75);
  doc.text(`Date of Issue: ${todayStr}`, 196, 75, { align: 'right' });

  const employeeIdentity = `${employee.name || 'Employee'} (Employee Code: ${employee.empCode || employee.employeeId || 'HTS-EMP'})`;
  const employmentIntro = `has been employed with Harix Tech Solutions Pvt. Ltd. from ${employee.dateOfJoining || employee.joinDate || '01-Aug-2025'} to the present date.`;
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  let lineX = 14;
  let lineY = 91;
  const maxLineX = 196;
  const drawInlineSegment = (text, fontStyle) => {
    doc.setFont('helvetica', fontStyle);
    const words = text.match(/\S+\s*/g) || [];
    words.forEach(word => {
      const wordWidth = doc.getTextWidth(word);
      if (lineX > 14 && lineX + wordWidth > maxLineX) {
        lineX = 14;
        lineY += 5.2;
      }
      doc.text(word, lineX, lineY);
      lineX += wordWidth;
    });
  };
  drawInlineSegment('This is to formally certify that ', 'normal');
  drawInlineSegment(employeeIdentity, 'bold');
  drawInlineSegment(' ' + employmentIntro, 'normal');

  let bodyY = lineY + 11;
  const drawCertificateParagraph = (text) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, 182);
    doc.text(lines, 14, bodyY, { lineHeightFactor: 1.5 });
    bodyY += lines.length * 6.2 + 7;
  };
  drawCertificateParagraph(`has been employed with Harix Tech Solutions Pvt. Ltd. from ${employee.dateOfJoining || employee.joinDate || '01-Aug-2025'} to the present date.`);
  drawCertificateParagraph(`During their tenure with the company, they held the position of ${employee.designation || 'Software Engineer'} within the ${employee.department || 'Engineering'} Department.`);
  drawCertificateParagraph('Throughout their association with us, they demonstrated exceptional technical competency, professional dedication, and integrity. Their contributions to client implementations, enterprise web architecture, and sprint deliverables were consistently exemplary.');
  drawCertificateParagraph('We appreciate their valuable service and wish them the absolute best in all their future professional endeavors.');

  const sigY = 220;
  doc.setFont('helvetica', 'bold');
  doc.text('For Harix Tech Solutions Pvt. Ltd.', 14, sigY);
  doc.addImage(companySignatureDataUrl, 'PNG', 14, sigY + 2, 31, 17);
  doc.setFont('helvetica', 'normal');
  doc.text('Authorized Signatory', 14, sigY + 24);
  doc.text('Name: Tamilarasi Nagarajan', 14, sigY + 30);
  doc.text('Designation: Managing Director', 14, sigY + 36);
  doc.text('Chennai Headquarters, Tamil Nadu, India', 14, sigY + 42);

  doc.save(`Experience_Certificate_${(employee.name || 'Employee').replace(/\s+/g, '_')}.pdf`);
};

// Generic PDF Report Generator
export const generateReportPDF = (title, columns, rows, summaryText = '', settings = {}) => {
  const doc = new jsPDF();
  const primaryColor = [11, 99, 214];
  const safeColumns = Array.isArray(columns) ? columns.map(column => safePdfCell(column)) : [];
  const safeRows = Array.isArray(rows) ? rows.map(row => (Array.isArray(row) ? row : []).map(safePdfCell)) : [];

  // Header Banner
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 31, 210, 1, 'F');
  drawHarixDocumentBrand(doc, { x: 14, y: 3, inverse: false });
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'bold');
  doc.text(settings?.companyName || 'Harix Tech Solutions Pvt. Ltd.', 14, 21);
  doc.setFont('helvetica', 'normal');
  doc.text(settings?.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045', 14, 25);
  doc.text(`GSTIN: ${settings?.gstin || '33AABCH1234F1Z5'} | Email: ${settings?.email || 'billing@harixtech.com'}`, 14, 29);
  doc.setTextColor(...primaryColor);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(String(title || 'Report').toUpperCase(), 196, 12, { align: 'right', maxWidth: 100 });

  const todayStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  doc.text(`Generated: ${todayStr}`, 196, 15, { align: 'right' });

  const startY = 39;
  autoTable(doc, {
    startY,
    head: [safeColumns],
    body: safeRows,
    theme: 'grid',
    headStyles: { fillColor: primaryColor, fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2 }
  });

  if (summaryText) {
    autoTable(doc, {
      startY: (doc.lastAutoTable?.finalY || startY) + 3,
      body: [[summaryText]],
      theme: 'plain',
      styles: { fontSize: 7.5, fontStyle: 'bold', cellPadding: 2, textColor: [51, 65, 85], overflow: 'linebreak' }
    });
  }

  const pageCount = doc.internal.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(245, 158, 11);
    doc.line(14, 284, 196, 284);
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`GSTIN: ${settings?.gstin || '33AABCH1234F1Z5'} | ${settings?.email || 'billing@harixtech.com'} | Total Records: ${safeRows.length}`, 14, 289);
    doc.text(`Page ${page} of ${pageCount}`, 196, 289, { align: 'right' });
  }

  doc.save(`Harix_${title.replace(/[^a-zA-Z0-9]/g, '_')}_${todayStr}.pdf`);
};

// Official Monthly Pay Slip PDF Generator
export const generatePaySlipPDF = (employee, payrollData, settings, { print = false } = {}) => {
  const doc = new jsPDF();
  const primaryColor = [30, 58, 138]; // blue-900
  const secondaryColor = [71, 85, 105];

  // 1. Header Banner
  doc.setFillColor(...primaryColor);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(settings?.companyName || 'Harix Tech Solutions Pvt. Ltd.', 14, 12);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(settings?.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045', 14, 18);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('MONTHLY PAY SLIP', 196, 13, { align: 'right' });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(payrollData?.monthName || 'Current Billing Cycle', 196, 19, { align: 'right' });

  // 2. Employee & Bank Meta
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('EMPLOYEE PARTICULARS:', 14, 34);

  const empDetails = [
    ['Employee Name:', employee.name || '-', 'Employee Code:', employee.empCode || employee.employeeId || 'HTS-001'],
    ['Designation:', employee.designation || 'Engineer', 'Department:', employee.department || 'Operations'],
    ['Date of Joining:', employee.joinDate || employee.dateOfJoining || '2025-01-01', 'Bank Name:', settings?.bankName || 'HDFC Bank Ltd'],
    ['Shift Hours:', `${employee.shiftStart || '09:30 AM'} - ${employee.shiftEnd || '06:00 PM'}`, 'Salary Account No:', settings?.accountNumber || '50200088991122']
  ];

  autoTable(doc, {
    startY: 37,
    body: empDetails,
    theme: 'plain',
    styles: { fontSize: 7.5, cellPadding: 1.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 32 },
      1: { cellWidth: 64 },
      2: { fontStyle: 'bold', cellWidth: 36 },
      3: { cellWidth: 50 }
    }
  });

  // 3. Attendance & Work Hours Calculation Table
  let currentY = doc.lastAutoTable?.finalY + 4 || 65;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('ATTENDANCE, LEAVES & PAYABLE DAYS BREAKDOWN:', 14, currentY);

  const daysData = [
    [
      `Working-Day Basis: ${payrollData.workingDaysPerMonth || 26}`,
      `Unpaid Days: ${payrollData.unapprovedLeaves}`,
      `Half Days: ${payrollData.halfDays}`,
      `Permission Hours: ${payrollData.permissionHours || 0} hrs`
    ],
    [
      `Daily Rate: Rs. ${payrollData.dailyRate}/day`,
      `Hourly Rate: Rs. ${payrollData.hourlyRate || 0}/hour`,
      `Payable Days: ${payrollData.payableDays} Days`,
      `Worked Hours: ${payrollData.totalHoursWorked || 0} hrs`
    ]
  ];

  autoTable(doc, {
    startY: currentY + 3,
    body: daysData,
    theme: 'grid',
    headStyles: { fillColor: [241, 245, 249] },
    styles: { fontSize: 7.5, cellPadding: 2, fontStyle: 'bold', textColor: [30, 41, 59] }
  });

  // 4. Earnings vs Deductions Table
  currentY = doc.lastAutoTable?.finalY + 6 || 105;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('PAYROLL COMPUTATION (26 WORKING DAYS; HALF DAY = 0.5; PERMISSION = HOURLY RATE x HOURS):', 14, currentY);

  const unpaidLeaveDeduction = Number(payrollData.unpaidLeaveDeduction) || 0;
  const halfDayDeduction = Number(payrollData.halfDayDeduction) || 0;
  const permissionDeduction = Number(payrollData.permissionDeduction) || 0;
  const otherDeductions = Number(payrollData.deductions) || 0;
  const totalDeductions = unpaidLeaveDeduction + halfDayDeduction + permissionDeduction + otherDeductions;
  const earningsDeductions = [
    ['Monthly Basic Salary', `Rs. ${payrollData.basicSalary?.toLocaleString('en-IN')}`, 'Unpaid Absence / Leave', `Rs. ${unpaidLeaveDeduction.toLocaleString('en-IN')}`],
    ['Earned Basic Pay After Attendance', `Rs. ${payrollData.earnedBasic?.toLocaleString('en-IN')}`, 'Half-Day Deduction', `Rs. ${halfDayDeduction.toLocaleString('en-IN')}`],
    ['Approved Incentives', `Rs. ${payrollData.incentives?.toLocaleString('en-IN')}`, `Permission Deduction (${payrollData.permissionHours || 0} hours)`, `Rs. ${permissionDeduction.toLocaleString('en-IN')}`],
    ['Monthly Working-Day Basis', '26 days', 'Statutory / Other Salary Deduction', `Rs. ${otherDeductions.toLocaleString('en-IN')}`],
    ['Gross Pay Basis (Basic + Incentives)', `Rs. ${(payrollData.basicSalary + payrollData.incentives)?.toLocaleString('en-IN')}`, 'Total Deductions', `Rs. ${totalDeductions.toLocaleString('en-IN')}`],
    ['Net Disbursed Amount', `Rs. ${payrollData.netSalary?.toLocaleString('en-IN')}`, '', '']
  ];

  autoTable(doc, {
    startY: currentY + 3,
    head: [['Earnings Head', 'Amount (INR)', 'Deductions Head', 'Amount (INR)']],
    body: earningsDeductions,
    theme: 'grid',
    headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    columnStyles: {
      0: { cellWidth: 65 },
      1: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 60 },
      3: { cellWidth: 33, halign: 'right', fontStyle: 'bold', textColor: [225, 29, 72] }
    }
  });

  // Net Salary Callout Box
  currentY = doc.lastAutoTable?.finalY + 6 || 165;
  doc.setFillColor(240, 253, 244);
  doc.roundedRect(14, currentY, 182, 18, 2, 2, 'F');
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 101, 52);
  doc.text('NET SALARY PAYABLE:', 18, currentY + 7);
  doc.setFontSize(12);
  doc.text(`Rs. ${payrollData.netSalary?.toLocaleString('en-IN')}`, 190, currentY + 8, { align: 'right' });
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Amount in Words: ${numberToWords(payrollData.netSalary)}`, 18, currentY + 14);

  // Footer & Computer Generated Disclaimer
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text('This is a confidential computer-generated pay document from Harix Tech Solutions HRMS. No physical signature required.', 105, 285, { align: 'center' });

  const filename = `Payslip_${employee.name?.replace(/\s+/g, '_')}_${payrollData?.monthName?.replace(/\s+/g, '_') || 'Current'}.pdf`;
  if (print) return printPdfDocument(doc, filename);
  doc.save(filename);
  return true;
};
