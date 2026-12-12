import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Edit3, Building2, MapPin, Layers, DollarSign, UserCheck } from 'lucide-react';

export const EditEnquiryModal = ({ isOpen, onClose, enquiry, onMakeClient }) => {
  const { updateEnquiry, productList, employees } = useApp();

  const [formData, setFormData] = useState({
    companyName: '',
    customerName: '',
    phone: '',
    email: '',
    state: 'Tamil Nadu',
    district: 'Chennai',
    area: '',
    nextFollowUpDate: '',
    projectName: '',
    projectRemark: '',
    totalBranches: 1,
    quotationValue: '',
    amcValue: '',
    status: 'New',
    priority: 'Medium',
    assignedToName: ''
  });

  useEffect(() => {
    if (enquiry) {
      setFormData({
        companyName: enquiry.companyName || '',
        customerName: enquiry.customerName || '',
        phone: enquiry.phone || '',
        email: enquiry.email || '',
        state: enquiry.state || 'Tamil Nadu',
        district: enquiry.district || 'Chennai',
        area: enquiry.area || '',
        nextFollowUpDate: enquiry.nextFollowUpDate || '',
        projectName: enquiry.projectName || enquiry.interestedProduct || productList[0] || '',
        projectRemark: enquiry.projectRemark || enquiry.notes || '',
        totalBranches: enquiry.totalBranches || 1,
        quotationValue: enquiry.quotationValue || enquiry.budget || '',
        amcValue: enquiry.amcValue || '',
        status: enquiry.status || 'New',
        priority: enquiry.priority || 'Medium',
        assignedToName: enquiry.assignedToName || (employees[0] ? employees[0].name : 'Administrator')
      });
    }
  }, [enquiry, isOpen]);

  if (!isOpen || !enquiry) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const updated = await updateEnquiry(enquiry.id, {
      ...formData,
      totalBranches: Number(formData.totalBranches) || 1,
      quotationValue: Number(formData.quotationValue) || 0,
      amcValue: Number(formData.amcValue) || 0,
      budget: Number(formData.quotationValue) || 0,
      interestedProduct: formData.projectName,
      notes: formData.projectRemark
    });
    if (!updated) return;
    alert('Enquiry updated successfully!');
    onClose();
  };

  const handleConvertToClientDirect = () => {
    onMakeClient?.(enquiry);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Edit3 className="w-5 h-5 text-amber-300" />
            <h3 className="font-bold text-base">Edit Enquiry ({enquiry.enquiryNo})</h3>
          </div>
          <button 
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* Quick status bar */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-slate-700">Enquiry Status:</span>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-bold text-blue-700 outline-none"
              >
                <option value="New">New Lead</option>
                <option value="In Discussion">In Discussion</option>
                <option value="Quotation Sent">Quotation Sent</option>
                <option value="Converted">Converted to Client</option>
                <option value="Lost">Lost / Dropped</option>
              </select>
            </div>

            {enquiry.status !== 'Converted' && onMakeClient && (
              <button
                type="button"
                onClick={handleConvertToClientDirect}
                className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg shadow-xs transition"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Convert to Client Now</span>
              </button>
            )}
          </div>

          {/* Section 1: Client & Contact Info */}
          <div>
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1 mb-2">
              {/* <Building2 className="w-3.5 h-3.5 text-blue-600" /> */}
              <span>1. Client & Contact Information</span>
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Company / Client Name *</label>
                <input
                  type="text"
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Contact Person *</label>
                <input
                  type="text"
                  value={formData.customerName}
                  onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mobile / Phone *</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Address Details */}
          <div className="pt-2 border-t border-slate-100">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1 mb-2">
              {/* <MapPin className="w-3.5 h-3.5 text-blue-600" /> */}
              <span>2. Address Details</span>
            </span>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">State</label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">District</label>
                <input
                  type="text"
                  value={formData.district}
                  onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Area / Locality</label>
                <input
                  type="text"
                  value={formData.area}
                  onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Project & Follow-up Details */}
          <div className="pt-2 border-t border-slate-100">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1 mb-2">
              {/* <Layers className="w-3.5 h-3.5 text-blue-600" /> */}
              <span>3. Project & Follow-up Scope</span>
            </span>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Project Name *</label>
                <input
                  type="text"
                  value={formData.projectName}
                  onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Total Branches</label>
                <input
                  type="number"
                  min="1"
                  value={formData.totalBranches}
                  onChange={(e) => setFormData({ ...formData, totalBranches: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Next Follow-up Date <span className="font-normal text-slate-400">(Optional)</span></label>
                <input
                  type="date"
                  value={formData.nextFollowUpDate}
                  onChange={(e) => setFormData({ ...formData, nextFollowUpDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assigned Sales Executive</label>
                <select
                  value={formData.assignedToName}
                  onChange={(e) => setFormData({ ...formData, assignedToName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-blue-500 outline-none"
                >
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.name}>{emp.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3">
              <label className="block font-semibold text-slate-700 mb-1">Project Remark / Scope Requirements</label>
              <textarea
                value={formData.projectRemark}
                onChange={(e) => setFormData({ ...formData, projectRemark: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
              />
            </div>
          </div>

          {/* Section 4: Commercials */}
          <div className="pt-2 border-t border-slate-100">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1 mb-2">
              {/* <DollarSign className="w-3.5 h-3.5 text-blue-600" /> */}
              <span>4. Commercials & Valuation</span>
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Quotation Value (₹)</label>
                <input
                  type="number"
                  value={formData.quotationValue}
                  onChange={(e) => setFormData({ ...formData, quotationValue: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Annual AMC (₹)</label>
                <input
                  type="number"
                  value={formData.amcValue}
                  onChange={(e) => setFormData({ ...formData, amcValue: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-md transition"
            >
              Update Enquiry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
