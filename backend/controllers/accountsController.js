import { getStore } from '../models/dbModel.js';

export const getLedgers = async (req, res) => {
  try {
    const store = getStore();
    return res.json({ success: true, data: store.ledgers });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createLedger = async (req, res) => {
  try {
    const store = getStore();
    const newLedger = {
      id: `led-${Date.now()}`,
      status: 'Active',
      currentBalance: Number(req.body.openingBalance) || 0,
      ...req.body
    };
    store.ledgers.unshift(newLedger);
    return res.status(201).json({ success: true, data: newLedger });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getVouchers = async (req, res) => {
  try {
    const store = getStore();
    return res.json({ success: true, data: store.vouchers });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createVoucher = async (req, res) => {
  try {
    const store = getStore();
    const newVoucher = {
      id: `vch-${Date.now()}`,
      voucherNo: req.body.voucherNo || `VCH-${String(store.vouchers.length + 1001)}`,
      date: new Date().toISOString().split('T')[0],
      ...req.body
    };
    store.vouchers.unshift(newVoucher);
    return res.status(201).json({ success: true, data: newVoucher });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
