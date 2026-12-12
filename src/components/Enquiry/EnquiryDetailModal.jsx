import React from 'react';
import { 
  X, 
  Building2, 
  User, 
  Phone, 
  Mail, 
  Calendar, 
  Tag, 
  FileText, 
  CheckCircle 
} from 'lucide-react';

export const EnquiryDetailModal = ({ isOpen, onClose, enquiry, onMakeClient, onQuote }) => {
  if (!isOpen || !enquiry) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="font-mono text-xs font-bold text-blue-100 bg-white/20 px-2 py-0.5 rounded border border-white/30">
              {enquiry.enquiryNo}
            </span>
            <h3 className="font-bold text-base text-white">{enquiry.companyName}</h3>
          </div>
          <button 
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-700">
          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div>
              <span className="text-slate-500 block text-[11px]">Contact Person</span>
              <strong className="text-slate-900 text-sm">{enquiry.customerName}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Enquiry Status</span>
              <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full font-bold text-[10px] ${
                enquiry.status === 'New' ? 'bg-blue-100 text-blue-800' :
                enquiry.status === 'Converted' ? 'bg-emerald-100 text-emerald-800' :
                'bg-slate-200 text-slate-800'
              }`}>
                {enquiry.status}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center space-x-2">
              <Phone className="w-4 h-4 text-slate-400" />
              <span>{enquiry.phone}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Mail className="w-4 h-4 text-slate-400" />
              <span>{enquiry.email || 'No email specified'}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Tag className="w-4 h-4 text-slate-400" />
              <span>Product: <strong>{enquiry.interestedProduct}</strong></span>
            </div>
            <div className="flex items-center space-x-2">
              <span>Budget: <strong className="text-emerald-700">₹{(enquiry.budget || 0).toLocaleString('en-IN')}</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <span className="text-slate-500 block">Lead Source</span>
              <span className="font-medium text-slate-800">{enquiry.leadSource || 'Direct'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Industry</span>
              <span className="font-medium text-slate-800">{enquiry.industry || 'General'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Assigned Representative</span>
              <span className="font-medium text-slate-800">{enquiry.assignedToName || 'Hariharan S'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Date of Enquiry</span>
              <span className="font-medium text-slate-800">{enquiry.date}</span>
            </div>
          </div>

          {enquiry.notes && (
            <div className="pt-2 border-t border-slate-100">
              <span className="text-slate-500 block mb-1">Requirement Notes:</span>
              <div className="bg-amber-50/60 p-3 rounded-lg border border-amber-200/60 text-slate-800">
                {enquiry.notes}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-[11px] text-slate-500 font-mono">
              Interactions: <strong className="text-purple-700">{(enquiry.interactions || []).length || 1} logged</strong>
            </span>

            <div className="flex items-center space-x-2">
              {enquiry.status !== 'Converted' && onMakeClient && (
                <button
                  onClick={() => {
                    onMakeClient(enquiry);
                    onClose();
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition"
                >
                  Make Client
                </button>
              )}

              {onQuote && (
                <button
                  onClick={() => {
                    onQuote(enquiry);
                    onClose();
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition"
                >
                  Generate Quote
                </button>
              )}

              <button
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
