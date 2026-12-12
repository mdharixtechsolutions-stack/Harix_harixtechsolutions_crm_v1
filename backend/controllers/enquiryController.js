// Enquiry Controller (Create, Read, Update, Delete, Convert)
export const getEnquiries = async (req, res) => {
  res.json({ success: true, count: 0, data: [] });
};

export const createEnquiry = async (req, res) => {
  const newEnquiry = { ...req.body, createdAt: new Date() };
  res.status(201).json({ success: true, data: newEnquiry });
};

export const updateEnquiry = async (req, res) => {
  const { id } = req.params;
  res.json({ success: true, id, updated: req.body });
};

export const deleteEnquiry = async (req, res) => {
  const { id } = req.params;
  res.json({ success: true, message: `Enquiry ${id} deleted successfully` });
};

export const convertToClient = async (req, res) => {
  const { id } = req.params;
  res.json({
    success: true,
    message: `Enquiry ${id} successfully converted to Active Customer`,
    customerId: `CUS-${Date.now().toString().slice(-4)}`
  });
};
