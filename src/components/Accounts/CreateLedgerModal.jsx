import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, BookPlus, Building, DollarSign, CheckCircle } from 'lucide-react';

export const standardAccountGroups = [
  'Bank Accounts',
  'Cash-in-hand',
  'Sundry Debtors',
  'Sundry Creditors',
  'Direct Income',
  'Indirect Income',
  'Direct Expenses',
  'Indirect Expenses',
  'Capital Account',
  'Fixed Assets',
  'Current Assets',
  'Current Liabilities',
  'Loans (Liability)'
];

export const CreateLedgerModal = ({ isOpen, onClose }) => {
  const { addLedger } = useApp();

  const [formData, setFormData] = useState({
    group: standardAccountGroups[0],
    name: '',
    openingBalance: '',
    openingType: 'Dr',
    description: '',
    contactPerson: '',
    phone: ''
  });

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('Ledger Name is required.');
      return;
    }

    const balance = Number(formData.openingBalance) || 0;

    const newLed = addLedger({
      name: formData.name.trim(),
      group: formData.group,
      openingBalance: balance,
      openingType: formData.openingType,
      currentBalance: balance,
      description: formData.description,
      contactPerson: formData.contactPerson,
      phone: formData.phone
    });

    alert(`Ledger "${newLed.name || formData.name}" created successfully under ${formData.group}!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-gradient-to-r from-emerald-700 to-teal-800 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <BookPlus className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-base">Create New Ledger Account</h3>
              <p className="text-[11px] text-teal-100">Chart of Accounts • Double-Entry Ledger Book</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-xl transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* Field 1: Account Group */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Account Group *
            </label>
            <select
              value={formData.group}
              onChange={(e) => setFormData({ 
                ...formData, 
                group: e.target.value,
                // auto set Dr/Cr based on accounting group convention
                openingType: (e.target.value.includes('Income') || e.target.value.includes('Creditor') || e.target.value.includes('Capital') || e.target.value.includes('Liability')) ? 'Cr' : 'Dr'
              })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 focus:border-emerald-500 outline-none"
            >
              {standardAccountGroups.map(grp => (
                <option key={grp} value={grp}>{grp}</option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400 mt-1">
              Determines classification in Trial Balance, P&L, and Balance Sheet.
            </p>
          </div>

          {/* Field 2: Ledger Name */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Ledger Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              placeholder="e.g. State Bank of India Current A/c, Office Stationery, Server Hosting"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none"
            />
          </div>

          {/* Field 3: Opening Balance & Dr/Cr */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Opening Balance (₹)
              </label>
              <input
                type="number"
                value={formData.openingBalance}
                onChange={(e) => setFormData({ ...formData, openingBalance: e.target.value })}
                placeholder="0"
                min="0"
                step="any"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-900 focus:border-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Balance Type *
              </label>
              <select
                value={formData.openingType}
                onChange={(e) => setFormData({ ...formData, openingType: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-emerald-700 focus:border-emerald-500 outline-none"
              >
                <option value="Dr">Dr (Debit)</option>
                <option value="Cr">Cr (Credit)</option>
              </select>
            </div>
          </div>

          {/* Optional Details */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Contact Person (Optional)</label>
              <input
                type="text"
                value={formData.contactPerson}
                onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                placeholder="Manager / Accountant"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone Number (Optional)</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-lg shadow-emerald-600/30 transition flex items-center space-x-1.5"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Save & Publish Ledger</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
