const same = (left, right) => left != null && right != null && String(left) === String(right);

export const getCustomerBalance = (customer, invoices = [], receipts = []) => {
  if (!customer) return { invoiceDue: 0, amcDue: 0, totalDue: 0 };

  const customerInvoices = invoices.filter(invoice =>
    same(invoice.clientId, customer.id)
    || same(invoice.customerId, customer.customerId)
    || (invoice.companyName && invoice.companyName === customer.companyName)
  );
  const amcDue = Math.max(0, Number(customer.amcDueAmount) || 0);
  let invoiceDue;

  if (customerInvoices.length) {
    const invoiceBalance = customerInvoices.reduce((sum, invoice) => {
      const due = invoice.dueAmount != null
        ? Number(invoice.dueAmount)
        : Number(invoice.totalAmount || 0) - Number(invoice.paidAmount || 0);
      return sum + Math.max(0, Number.isFinite(due) ? due : 0);
    }, 0);
    // Unallocated customer credit offsets what they still owe.
    invoiceDue = Math.max(0, invoiceBalance - (Number(customer.advanceBalance) || 0));
  } else {
    const storedDue = Math.max(0, Number(customer.pendingOutstanding) || 0);
    if (storedDue > 0) {
      invoiceDue = storedDue;
    } else {
      // Older client records may have an order value and receipt/advance,
      // but no invoice row or correctly maintained pendingOutstanding field.
      const customerReceipts = receipts.filter(receipt =>
        same(receipt.customerId, customer.id)
        || same(receipt.customerId, customer.customerId)
        || (receipt.companyName && receipt.companyName === customer.companyName)
      );
      const paidAgainstOrders = customerReceipts.reduce((sum, receipt) =>
        sum + Math.max(0, Number(receipt.appliedToInvoice) || 0), 0);
      const outstandingAdvance = Math.max(0, Number(customer.advanceBalance) || 0);
      const orderValue = Math.max(0, Number(customer.totalOrdersValue || customer.totalDealValue) || 0);
      invoiceDue = Math.max(0, orderValue - paidAgainstOrders - outstandingAdvance);
    }
  }

  return { invoiceDue, amcDue, totalDue: invoiceDue + amcDue };
};
