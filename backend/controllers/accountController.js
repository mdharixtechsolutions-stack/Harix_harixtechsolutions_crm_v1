// Accounts Controller - Ledgers, Vouchers, Balance Sheet, Outstanding
export const getLedgers = async (req, res) => {
  res.json({ success: true, count: 0, data: [] });
};

export const createLedger = async (req, res) => {
  res.status(201).json({ success: true, data: req.body });
};

export const getVouchers = async (req, res) => {
  res.json({ success: true, count: 0, data: [] });
};

export const createVoucher = async (req, res) => {
  const voucher = {
    ...req.body,
    voucherNo: req.body.voucherNo || `VCH-${Date.now().toString().slice(-6)}`,
    createdAt: new Date()
  };
  res.status(201).json({ success: true, data: voucher });
};

export const getBalanceSheet = async (req, res) => {
  res.json({
    success: true,
    asOnDate: new Date().toISOString().split('T')[0],
    data: {
      assets: {
        fixedAssets: 1850000,
        currentAssets: 3450000,
        totalAssets: 5300000
      },
      liabilities: {
        capitalAccount: 3500000,
        currentLiabilities: 850000,
        netProfit: 950000,
        totalLiabilitiesAndEquity: 5300000
      }
    }
  });
};
