// Customer Controller
export const getCustomers = async (req, res) => {
  res.json({ success: true, count: 0, data: [] });
};

export const createCustomer = async (req, res) => {
  const customer = {
    ...req.body,
    customerId: req.body.customerId || `CUS-${Date.now().toString().slice(-4)}`,
    createdAt: new Date()
  };
  res.status(201).json({ success: true, data: customer });
};

export const updateCustomer = async (req, res) => {
  const { id } = req.params;
  res.json({ success: true, id, updated: req.body });
};
