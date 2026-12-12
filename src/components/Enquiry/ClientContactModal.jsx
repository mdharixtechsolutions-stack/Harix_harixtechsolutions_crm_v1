import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  X, 
  Building2, 
  User, 
  Phone, 
  Mail, 
  Globe, 
  MapPin, 
  Save, 
  Briefcase, 
  Layers,
  CheckCircle,
  ShieldCheck
} from 'lucide-react';

export const ClientContactModal = ({ isOpen, onClose, enquiry }) => {
  const { updateClientContactInfo, employees = [] } = useApp();

  const [formData, setFormData] = useState({
    companyName: '',
    customerName: '',
    designation: '',
    phone: '',
    alternatePhone: '',
    email: '',
    website: '',
    state: 'Tamil Nadu',
    district: 'Chennai',
    area: '',
    address: '',
    totalBranches: 1,
    industry: 'Healthcare',
    assignedToName: ''
  });

  useEffect(() => {
    if (enquiry) {
      setFormData({
        companyName: enquiry.companyName || '',
        customerName: enquiry.customerName || '',
        designation: enquiry.designation || 'Director / Manager',
        phone: enquiry.phone || '',
        alternatePhone: enquiry.alternatePhone || '',
        email: enquiry.email || '',
        website: enquiry.website || '',
        state: enquiry.state || 'Tamil Nadu',
        district: enquiry.district || 'Chennai',
        area: enquiry.area || '',
        address: enquiry.address || '',
        totalBranches: enquiry.totalBranches || 1,
        industry: enquiry.industry || 'Healthcare',
        assignedToName: enquiry.assignedToName || 'Anand V'
      });
    }
  }, [enquiry]);

  if (!isOpen || !enquiry) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.companyName.trim() || !formData.customerName.trim() || !formData.phone.trim()) {
      alert('Company Name, Contact Person, and Primary Phone are required fields.');
      return;
    }

    updateClientContactInfo(enquiry.id, formData);
    alert(`Client contact information for "${formData.companyName}" successfully updated!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-800 to-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <Building2 className="w-5 h-5 text-blue-300" />
            <div>
              <h3 className="font-bold text-base">Client Contact Information</h3>
              <p className="text-[11px] text-blue-200">Store and update corporate profile, communication contacts, and address</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* Section 1: Corporate Profile */}
          <div className="space-y-3">
            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider block">
              1. Corporate Profile & Industry
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Company / Organization Name *</label>
                <input
                  type="text"
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  required
                  placeholder="e.g. Apex Healthcare Ltd"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-900 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Industry / Domain</label>
                <select
                  value={formData.industry}
                  onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none"
                >
                  <option value="Healthcare">Healthcare & Hospitals</option>
                  <option value="Retail & POS">Retail, Supermarket & POS</option>
                  <option value="Manufacturing">Manufacturing & Textiles</option>
                  <option value="Logistics">Supply Chain & Logistics</option>
                  <option value="Education">Education & Institutions</option>
                  <option value="General">Corporate & General</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Website URL</label>
                <div className="relative">
                  <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://clientwebsite.com"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 outline-none font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Total Operating Branches</label>
                <input
                  type="number"
                  min="1"
                  value={formData.totalBranches}
                  onChange={(e) => setFormData({ ...formData, totalBranches: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-800 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Contact Persons */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider block">
              2. Key Contact Personnel
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Primary Contact Person *</label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    required
                    placeholder="e.g. Karthik Ramanathan"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 font-semibold text-slate-900 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Designation / Role</label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  placeholder="e.g. Managing Director / IT Head"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Primary Mobile Phone *</label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    required
                    placeholder="+91 98401 23456"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 font-bold outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alternate Phone / Landline</label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.alternatePhone}
                    onChange={(e) => setFormData({ ...formData, alternatePhone: e.target.value })}
                    placeholder="+91 44 2233 4455"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Official Email Address</label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="contact@company.com"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 outline-none font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Physical Address & Location */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider block">
              3. Client Office & Location Details
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">State</label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="Tamil Nadu"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">District / City</label>
                <input
                  type="text"
                  value={formData.district}
                  onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                  placeholder="Chennai"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Area / Suburb</label>
                <input
                  type="text"
                  value={formData.area}
                  onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                  placeholder="Guindy IT Corridor"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Street Address</label>
              <textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                rows={2}
                placeholder="Door No, Complex, Street Name, Landmark, Pincode"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none text-xs"
              />
            </div>
          </div>

          {/* Section 4: Account Ownership */}
          <div className="pt-2 border-t border-slate-100">
            <label className="block font-semibold text-slate-700 mb-1">Assigned Account Manager</label>
            <select
              value={formData.assignedToName}
              onChange={(e) => setFormData({ ...formData, assignedToName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-slate-800 outline-none"
            >
              {employees.map(emp => (
                <option key={emp.id} value={emp.name}>{emp.name} ({emp.designation})</option>
              ))}
              <option value="Hariharan S">Hariharan S (Managing Director)</option>
              <option value="Anand V">Anand V (Sales Lead)</option>
            </select>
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
              className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition flex items-center space-x-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Save Contact Details</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
