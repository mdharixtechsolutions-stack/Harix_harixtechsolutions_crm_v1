import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  CalendarCheck, 
  PlusCircle, 
  CheckCircle, 
  Clock, 
  PhoneCall, 
  Search,
  X
} from 'lucide-react';

export const FollowUpsView = () => {
  const { 
    followUps = [], 
    addFollowUp, 
    updateFollowUpStatus, 
    enquiries = [], 
    employees = [] 
  } = useApp();

  const safeFollowUps = Array.isArray(followUps) ? followUps : [];
  const safeEnquiries = Array.isArray(enquiries) ? enquiries : [];
  const safeEmployees = Array.isArray(employees) ? employees : [];

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    companyName: safeEnquiries[0] ? safeEnquiries[0].companyName : 'Apex Healthcare Ltd',
    customerName: safeEnquiries[0] ? safeEnquiries[0].customerName : 'Dr. Rajesh Kumar',
    phone: safeEnquiries[0] ? safeEnquiries[0].phone : '+91 98401 23456',
    remarks: 'Demo follow up and pricing review scheduled',
    nextFollowUpDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
    assignedToName: safeEmployees[0] ? safeEmployees[0].name : 'Hariharan S'
  });

  const handleCreate = (e) => {
    e.preventDefault();
    addFollowUp({
      ...formData,
      status: 'Pending'
    });
    alert('Follow-up scheduled successfully!');
    setIsModalOpen(false);
  };

  const filteredFollowUps = safeFollowUps.filter(f => {
    const matchesSearch = 
      (f.companyName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (f.customerName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (f.phone || '').includes(searchTerm);
    const matchesStatus = statusFilter === 'ALL' || f.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-1 items-center space-x-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search follow ups by company or contact..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-md shadow-blue-600/20 transition flex-shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Schedule Follow-Up</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="p-3.5">Company & Contact</th>
                <th className="p-3.5">Phone</th>
                <th className="p-3.5">Follow Up Notes</th>
                <th className="p-3.5">Scheduled Date</th>
                <th className="p-3.5">Assigned Rep</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredFollowUps.map(f => (
                <tr key={f.id} className="hover:bg-slate-50/80 transition">
                  <td className="p-3.5">
                    <div className="font-bold text-slate-900">{f.companyName}</div>
                    <div className="text-slate-500 text-[11px]">{f.customerName}</div>
                  </td>
                  <td className="p-3.5 font-mono text-slate-600">{f.phone}</td>
                  <td className="p-3.5 max-w-xs text-slate-700">{f.remarks}</td>
                  <td className="p-3.5 font-mono font-bold text-blue-600">{f.nextFollowUpDate}</td>
                  <td className="p-3.5">
                    <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px]">
                      {f.assignedToName}
                    </span>
                  </td>
                  <td className="p-3.5 text-center">
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      f.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {f.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    {f.status === 'Pending' ? (
                      <button
                        onClick={() => updateFollowUpStatus(f.id, 'Completed')}
                        className="inline-flex items-center space-x-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold px-2.5 py-1 rounded-lg border border-emerald-200 transition"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Mark Done</span>
                      </button>
                    ) : (
                      <span className="text-emerald-600 font-bold text-[11px]">✓ Done</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-blue-600 text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Schedule Sales Follow-Up</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-white/80 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Company / Organization *</label>
                <input
                  type="text"
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Person *</label>
                  <input
                    type="text"
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Next Follow-Up Date</label>
                  <input
                    type="date"
                    value={formData.nextFollowUpDate}
                    onChange={(e) => setFormData({ ...formData, nextFollowUpDate: e.target.value })}
                    required
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Sales Rep</label>
                  <select
                    value={formData.assignedToName}
                    onChange={(e) => setFormData({ ...formData, assignedToName: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white outline-none"
                  >
                    {employees.map(emp => <option key={emp.id} value={emp.name}>{emp.name}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Call / Meeting Agenda & Remarks</label>
                <textarea
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  rows={3}
                  required
                  placeholder="Details of client response, product interest, discount requests..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
                >
                  Schedule Follow-Up
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
