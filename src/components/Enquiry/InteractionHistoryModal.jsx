import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getIndiaDateString } from '../../utils/dateUtils';
import { 
  X, 
  Phone, 
  Mail, 
  Calendar, 
  Clock, 
  Video, 
  MapPin, 
  FileText, 
  MessageSquare, 
  Send, 
  CheckCircle, 
  AlertCircle, 
  User, 
  DollarSign, 
  PlusCircle, 
  ArrowRight,
  Sparkles,
  Tag,
  ShieldCheck,
  Building2,
  ChevronDown
} from 'lucide-react';

export const InteractionHistoryModal = ({ isOpen, onClose, enquiry, onMakeClient }) => {
  const { 
    addEnquiryInteraction, 
    updateLeadStatus, 
    currentUser = {},
    employees = []
  } = useApp();

  // Log interaction form state - ALWAYS at top level
  const [formType, setFormType] = useState('Phone Call');
  const [formDate, setFormDate] = useState(getIndiaDateString());
  const [formTime, setFormTime] = useState(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  const [formSummary, setFormSummary] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formNextFollowUp, setFormNextFollowUp] = useState('');
  const [formStatusUpdate, setFormStatusUpdate] = useState('New');
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    if (enquiry) {
      setFormNextFollowUp(enquiry.nextFollowUpDate || getIndiaDateString(3));
      setFormStatusUpdate(enquiry.status || 'New');
    }
  }, [enquiry]);

  if (!isOpen || !enquiry) return null;

  const interactions = Array.isArray(enquiry.interactions) ? enquiry.interactions : [];

  const displayInteractions = interactions;

  const handleLogInteraction = async (e) => {
    e.preventDefault();
    if (!formSummary.trim()) {
      alert('Please provide a brief summary of the interaction.');
      return;
    }

    setIsSubmitting(true);
    try {
      const savedInteraction = await addEnquiryInteraction(enquiry.id, {
        type: formType,
        date: formDate,
        time: formTime,
        summary: formSummary.trim(),
        notes: formNotes.trim(),
        nextFollowUp: formNextFollowUp,
        leadStatus: formStatusUpdate,
        loggedBy: currentUser?.name || 'Administrator'
      });
      if (savedInteraction) {
        setFormSummary('');
        setFormNotes('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = (newStatus) => {
    if (newStatus === enquiry.status) return;
    const note = prompt(`Enter reason or note for updating lead status to "${newStatus}":`, `Status moved to ${newStatus}`);
    if (note !== null) {
      updateLeadStatus(enquiry.id, newStatus, note);
    }
  };

  const getInteractionIcon = (type) => {
    switch (type) {
      case 'Phone Call':
        return <Phone className="w-4 h-4 text-blue-600" />;
      case 'Email':
        return <Mail className="w-4 h-4 text-purple-600" />;
      case 'Online Demo':
      case 'Online Demo / Meeting':
        return <Video className="w-4 h-4 text-emerald-600" />;
      case 'In-Person Meeting':
      case 'In-Person Visit':
        return <MapPin className="w-4 h-4 text-rose-600" />;
      case 'Quotation Sent':
        return <DollarSign className="w-4 h-4 text-amber-600" />;
      case 'Status Change':
        return <Sparkles className="w-4 h-4 text-indigo-600" />;
      default:
        return <MessageSquare className="w-4 h-4 text-slate-600" />;
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Converted':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'Lost':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      case 'Quotation Sent':
        return 'bg-indigo-100 text-indigo-800 border-indigo-300';
      case 'In Discussion':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'Demo Scheduled':
        return 'bg-cyan-100 text-cyan-800 border-cyan-300';
      default:
        return 'bg-blue-100 text-blue-800 border-blue-300';
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="font-mono text-xs font-bold text-blue-300 bg-blue-900/60 px-2.5 py-1 rounded-lg border border-blue-400/30">
              {enquiry.enquiryNo}
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-bold text-base">{enquiry.companyName}</h3>
                <span className="text-xs text-slate-400">• CRM Interaction Timeline</span>
              </div>
              <p className="text-[11px] text-slate-300">
                Contact: <strong className="text-white">{enquiry.customerName}</strong> ({enquiry.phone})
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {/* Quick Status Changer Dropdown */}
            <div className="flex items-center space-x-1.5 bg-white/10 px-2.5 py-1 rounded-xl border border-white/20">
              <span className="text-[11px] text-slate-300 font-medium">Status:</span>
              <select
                value={enquiry.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="bg-transparent text-white font-bold text-xs outline-none cursor-pointer"
              >
                <option value="New" className="text-slate-900">New</option>
                <option value="In Discussion" className="text-slate-900">In Discussion</option>
                <option value="Demo Scheduled" className="text-slate-900">Demo Scheduled</option>
                <option value="Quotation Sent" className="text-slate-900">Quotation Sent</option>
                <option value="Converted" className="text-slate-900">Converted (Client)</option>
                <option value="Lost" className="text-slate-900">Lost</option>
              </select>
            </div>

            <button 
              onClick={onClose}
              className="text-white/70 hover:text-white p-1 hover:bg-white/10 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Client Contact & Commercials Summary Strip */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold block">Contact Person</span>
            <span className="font-bold text-slate-900 block truncate">{enquiry.customerName}</span>
            <div className="flex items-center space-x-2 text-[11px] text-blue-600 mt-0.5">
              <a href={`tel:${enquiry.phone}`} className="hover:underline flex items-center space-x-0.5">
                <Phone className="w-3 h-3" />
                <span>{enquiry.phone}</span>
              </a>
            </div>
          </div>

          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold block">Location & Scope</span>
            <span className="font-semibold text-slate-800 block">
              {enquiry.district || 'Chennai'}, {enquiry.state || 'Tamil Nadu'}
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              {enquiry.totalBranches || 1} Operating {enquiry.totalBranches === 1 ? 'Branch' : 'Branches'}
            </span>
          </div>

          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold block">Product & Deal Value</span>
            <span className="font-bold text-slate-900 block truncate">{enquiry.projectName || enquiry.interestedProduct}</span>
            <span className="text-emerald-700 font-bold font-mono text-[11px]">
              ₹{(enquiry.quotationValue || enquiry.budget || 0).toLocaleString('en-IN')}
            </span>
          </div>

          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold block">Next Follow-Up</span>
            <div className="flex items-center space-x-1.5 font-bold text-indigo-700 mt-0.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>{enquiry.nextFollowUpDate || 'Not Scheduled'}</span>
            </div>
            <span className="text-[10px] text-slate-500 block truncate">
              Assigned: {enquiry.assignedToName || 'Sales Team'}
            </span>
          </div>
        </div>

        {/* Main Body: Log Form on Left, Timeline on Right */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Left Column (5 cols): Log New Interaction */}
          <div className="md:col-span-5 bg-slate-50/70 p-4 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
              <h4 className="font-bold text-xs text-slate-900 flex items-center space-x-1.5">
                <PlusCircle className="w-4 h-4 text-blue-600" />
                <span>Log New Interaction</span>
              </h4>
              <span className="text-[10px] text-slate-400 font-semibold uppercase">Real-Time CRM</span>
            </div>

            <form onSubmit={handleLogInteraction} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Interaction Type *</label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 outline-none"
                >
                  <option value="Phone Call">📞 Phone Call</option>
                  <option value="Email">📧 Email Correspondence</option>
                  <option value="Online Demo">💻 Online Demo / Meeting</option>
                  <option value="In-Person Meeting">🤝 In-Person Site Visit</option>
                  <option value="WhatsApp / Note">💬 WhatsApp / Quick Note</option>
                  <option value="Quotation Sent">📄 Proposal / Quotation Sent</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    required
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Time</label>
                  <input
                    type="text"
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    placeholder="11:30 AM"
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-mono outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Discussion Summary *</label>
                <input
                  type="text"
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  required
                  placeholder="e.g. Conducted live product demo with MD & Finance"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Detailed Discussion Notes</label>
                <textarea
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  rows={3}
                  placeholder="Customer requirements, feedback on modules, pricing discussion, next steps..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Next Follow-Up</label>
                  <input
                    type="date"
                    value={formNextFollowUp}
                    onChange={(e) => setFormNextFollowUp(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Update Status</label>
                  <select
                    value={formStatusUpdate}
                    onChange={(e) => setFormStatusUpdate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 outline-none"
                  >
                    <option value="New">New</option>
                    <option value="In Discussion">In Discussion</option>
                    <option value="Demo Scheduled">Demo Scheduled</option>
                    <option value="Quotation Sent">Quotation Sent</option>
                    <option value="Converted">Converted</option>
                    <option value="Lost">Lost</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-xs transition flex items-center justify-center space-x-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Save to Interaction History</span>
              </button>
            </form>
          </div>

          {/* Right Column (7 cols): Chronological Timeline */}
          <div className="md:col-span-7 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-bold text-xs text-slate-900 flex items-center space-x-1.5">
                <Clock className="w-4 h-4 text-purple-600" />
                <span>Client Interaction History & Activity Timeline ({displayInteractions.length})</span>
              </h4>
              <span className="text-[10px] text-slate-400">Latest activity on top</span>
            </div>

            {/* Timeline Stream */}
            <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {!displayInteractions.length && (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                  No interactions have been saved for this enquiry yet.
                </div>
              )}
              {displayInteractions.map((item, index) => (
                <div key={item.id || index} className="relative group">
                  {/* Timeline Node Icon */}
                  <div className="absolute -left-6 top-0 w-5 h-5 rounded-full bg-white border-2 border-slate-300 group-hover:border-blue-500 flex items-center justify-center transition shadow-xs">
                    <div className="w-2 h-2 rounded-full bg-blue-600"></div>
                  </div>

                  {/* Card Content */}
                  <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 transition space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2">
                        <span className="p-1.5 bg-slate-50 rounded-lg border border-slate-200">
                          {getInteractionIcon(item.type)}
                        </span>
                        <div>
                          <span className="font-bold text-xs text-slate-900 block">{item.summary}</span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {item.type} • Logged by <strong className="text-slate-700">{item.loggedBy || 'Sales Team'}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <span className="font-mono text-[11px] font-bold text-slate-700 block">{item.date}</span>
                        {item.time && <span className="font-mono text-[10px] text-slate-400">{item.time}</span>}
                      </div>
                    </div>

                    {item.notes && (
                      <p className="text-xs text-slate-600 bg-slate-50/70 p-2.5 rounded-xl border border-slate-100 whitespace-pre-wrap">
                        {item.notes}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[11px] pt-1 text-slate-500">
                      {item.nextFollowUp ? (
                        <div className="flex items-center space-x-1 text-indigo-600 font-semibold">
                          <Calendar className="w-3 h-3" />
                          <span>Follow-up: <strong>{item.nextFollowUp}</strong></span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No follow-up set</span>
                      )}

                      {item.outcome && (
                        <span className="font-medium text-slate-700">
                          Outcome: {item.outcome}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer with Direct Actions */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-500">Lead Status:</span>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getStatusBadgeClass(enquiry.status)}`}>
              {enquiry.status}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            {enquiry.status !== 'Converted' && onMakeClient && (
              <button
                onClick={() => {
                  onMakeClient(enquiry);
                  onClose();
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center space-x-1.5"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Direct Convert to Client</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-xl transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
