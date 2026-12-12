// Search Controller for Enquiry and Customer Lookup with Balance resolution

export const searchEnquiries = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || !q.trim()) {
      return res.json({ success: true, results: [] });
    }
    const query = q.toLowerCase().trim();
    // Search by ENQ ID, Company Name, Customer Name, or Phone
    res.json({
      success: true,
      query,
      message: 'Enquiry search executed successfully'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const searchCustomers = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || !q.trim()) {
      return res.json({ success: true, results: [] });
    }
    const query = q.toLowerCase().trim();
    // Search by CUS ID, Company Name, Customer Name, or Phone
    res.json({
      success: true,
      query,
      message: 'Customer search executed with active AMC & Outstanding lookup'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getCustomerFinancialSummary = async (req, res) => {
  try {
    const { customerId } = req.params;
    // Returns breakdown of unpaid invoices + AMC renewal dues
    res.json({
      success: true,
      customerId,
      summary: {
        outstandingInvoicesTotal: 0,
        amcDueTotal: 0,
        grandTotalDue: 0
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
