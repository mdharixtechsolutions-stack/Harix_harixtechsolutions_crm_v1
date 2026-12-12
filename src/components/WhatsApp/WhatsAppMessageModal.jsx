import React, { useState, useEffect } from 'react';
import { 
  X, 
  Send, 
  ExternalLink, 
  Copy, 
  Check, 
  Building2, 
  Phone, 
  User, 
  CheckCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

/**
 * Enterprise WhatsApp Cloud API & wa.me Dispatch Modal
 * Provides:
 * - Direct wa.me trigger (https://wa.me/{mobile}?text=...)
 * - WhatsApp Business Cloud API webhook execution & interaction audit logging
 * - Dynamic customizable business templates (Follow-up, Proposal link, Due clearance, AMC alert)
 */
export const WhatsAppMessageModal = ({ 
  isOpen, 
  onClose, 
  recipient = {}, // { name, companyName, phone, quotationValue, dueAmount, projectName, enquiryNo, recordId, recordType }
  recordType = 'enquiry' // 'enquiry' or 'customer'
}) => {
  const { sendWhatsAppCloudMessage, showToast, settings = {} } = useApp();
  const [copied, setCopied] = useState(false);
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('followup');
  const [customMessage, setCustomMessage] = useState('');
  const [isSendingCloud, setIsSendingCloud] = useState(false);

  const safeRecipient = recipient || {};
  const cleanPhone = (safeRecipient.phone || '').replace(/[^0-9]/g, '');
  const formattedPhone = cleanPhone.startsWith('91') || cleanPhone.length > 10 ? cleanPhone : `91${cleanPhone}`;

  const customerName = safeRecipient.name || safeRecipient.customerName || 'Valued Client';
  const companyName = safeRecipient.companyName || 'Your Organization';
  const projectName = safeRecipient.projectName || safeRecipient.interestedProduct || safeRecipient.activeProducts?.[0] || 'Enterprise Software Solution';
  const quotationValue = safeRecipient.quotationValue || safeRecipient.budget || '1,80,000';
  const enquiryNo = safeRecipient.enquiryNo || 'ENQ-2026-001';
  const dueAmount = safeRecipient.dueAmount || safeRecipient.pendingOutstanding || '50,000';
  const companyPhone = settings?.phone || '+91 98400 12345';
  const companyTitle = settings?.companyName || 'Harix Tech Solutions';

  const templates = {
    followup: {
      id: 'followup',
      title: 'Lead Follow-up Greeting',
      badge: 'Sales Outreach',
      text: `Hello ${customerName}! 👋\n\nGreetings from ${companyTitle}. We received your inquiry regarding *${projectName}* for *${companyName}*.\n\nWe would love to schedule a quick 10-minute live demonstration tailored to your workflow requirements. Please let us know a convenient time today or tomorrow!\n\nBest regards,\n${companyTitle} Team\n📞 ${companyPhone}`
    },
    quote: {
      id: 'quote',
      title: 'Commercial Quotation Share',
      badge: 'Proposal Delivery',
      text: `Dear ${customerName},\n\nThank you for your interest in ${companyTitle}! 📄\n\nWe have generated your customized commercial proposal for *${projectName}* (Ref: *#${enquiryNo}* • Proposal Value: *₹${Number(quotationValue).toLocaleString('en-IN')}*).\n\n🔗 View & Download Official Proposal: https://harixtech.com/proposals/${enquiryNo}\n\nFeel free to reach out if you require any adjustments in module specifications!\n\n${companyTitle}`
    },
    payment: {
      id: 'payment',
      title: 'Payment & Balance Due',
      badge: 'Accounts Reminder',
      text: `Dear ${customerName} (${companyName}),\n\nHope you are doing well. This is a gentle reminder regarding your pending invoice balance of *₹${Number(dueAmount).toLocaleString('en-IN')}*.\n\n🏦 *Company Bank Particulars:*\nBank: ${settings?.bankName || 'HDFC Bank Ltd'}\nA/c No: ${settings?.accountNumber || settings?.accountNo || '50200088991122'}\nIFSC: ${settings?.ifscCode || 'HDFC0001234'}\nUPI ID: ${settings?.upiId || 'harixtech@hdfcbank'}\n\nPlease share transaction screenshot once remitted for instant receipt generation.`
    },
    amc: {
      id: 'amc',
      title: 'AMC Support Renewal Alert',
      badge: 'SLA Maintenance',
      text: `Dear ${customerName},\n\nYour Annual Maintenance Contract (AMC) for *${projectName}* with ${companyTitle} is due for scheduled renewal.\n\n🛡️ *Renewal Highlights:*\n• 24x7 Priority SLA & Emergency Patch Releases\n• Automated Daily Cloud Backups & Health Checks\n• 4 Free Scheduled On-site / Remote Technical Audits\n\nPlease confirm your renewal to ensure uninterrupted priority software support.\n\n${companyTitle} Support Team`
    },
    custom: {
      id: 'custom',
      title: 'Custom Direct Message',
      badge: 'Freeform Editor',
      text: `Hi ${customerName}, hope you're having a productive day! Let me know if you have any questions regarding your ${projectName} deployment.`
    }
  };

  useEffect(() => {
    if (templates[selectedTemplateKey]) {
      setCustomMessage(templates[selectedTemplateKey].text);
    }
  }, [selectedTemplateKey, recipient]);

  if (!isOpen) return null;

  const handleOpenWaMe = () => {
    if (!cleanPhone) {
      alert('Recipient does not have a valid mobile phone number.');
      return;
    }
    const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(customMessage)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    
    if (showToast) {
      showToast({
        title: 'WhatsApp Web Launched',
        message: `Redirecting to chat with ${customerName} (${formattedPhone}).`,
        type: 'success'
      });
    }
    onClose();
  };

  const handleSendCloudAPI = async () => {
    if (!cleanPhone) {
      alert('Recipient does not have a valid mobile phone number.');
      return;
    }
    setIsSendingCloud(true);
    
    setTimeout(() => {
      sendWhatsAppCloudMessage({
        to: formattedPhone,
        message: customMessage,
        templateName: templates[selectedTemplateKey]?.title || 'Direct Message',
        recordType,
        recordId: recipient.recordId || recipient.id,
        contactName: customerName,
        companyName
      });
      setIsSendingCloud(false);
      onClose();
    }, 600);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(customMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-4 sm:p-5 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="font-bold text-base sm:text-lg">WhatsApp Cloud API & Direct Dispatch</h2>
                <span className="bg-emerald-400/30 text-emerald-100 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300/30">
                  Meta Verified
                </span>
              </div>
              <p className="text-xs text-emerald-100/90 mt-0.5">
                Send official follow-ups, quotation links, and payment reminders with 1-click
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-white/20 rounded-xl text-white/80 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto text-xs">
          {/* Recipient Profile Card */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center text-sm">
                {customerName.charAt(0) || 'C'}
              </div>
              <div>
                <div className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
                  <span>{customerName}</span>
                  <span className="text-slate-400 font-normal">•</span>
                  <span className="text-slate-600 font-medium text-xs">{companyName}</span>
                </div>
                <div className="flex items-center space-x-2 text-[11px] text-slate-500 mt-0.5">
                  <span className="flex items-center space-x-1 font-mono text-emerald-700 font-bold">
                    <Phone className="w-3 h-3 text-emerald-600" />
                    <span>+{formattedPhone}</span>
                  </span>
                  <span>•</span>
                  <span className="text-slate-600">{projectName}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-1.5 bg-emerald-50 text-emerald-800 px-3 py-1 rounded-xl border border-emerald-200 text-[11px] font-semibold">
              <span>WhatsApp Cloud Active</span>
            </div>
          </div>

          {/* Template Selection Pills */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-2">
              Select Message Template:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.values(templates).slice(0, 4).map((tpl) => {
                const isSelected = selectedTemplateKey === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplateKey(tpl.id)}
                    className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#1768bc] border-[#1768bc] ring-2 ring-blue-500/20 text-white font-bold'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-[9px] uppercase font-bold ${isSelected ? 'text-white/75' : 'text-slate-400'}`}>{tpl.badge}</span>
                    </div>
                    <span className={`text-xs font-semibold leading-tight line-clamp-1 ${isSelected ? 'text-white' : 'text-slate-800'}`}>{tpl.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* WhatsApp Chat Preview Box */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-700">Message Content & Dynamic Variables:</span>
              <button
                type="button"
                onClick={handleCopy}
                className="text-slate-500 hover:text-emerald-700 font-semibold flex items-center space-x-1 transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Text'}</span>
              </button>
            </div>

            {/* Simulated WhatsApp Chat Environment */}
            <div className="bg-[#EFEAE2] p-4 rounded-2xl border border-slate-300/80 space-y-2 relative overflow-hidden shadow-inner">
              <div className="flex justify-end">
                <div className="bg-[#D9FDD3] text-slate-900 p-3 rounded-2xl rounded-tr-xs max-w-[90%] shadow-xs border border-emerald-200/60 text-xs whitespace-pre-wrap font-sans leading-relaxed">
                  <textarea
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    rows={7}
                    className="w-full bg-transparent border-none focus:outline-none resize-none text-slate-900 text-xs leading-relaxed font-sans"
                    placeholder="Type customized message..."
                  />
                  <div className="flex items-center justify-end space-x-1 mt-1 text-[10px] text-slate-500">
                    <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <CheckCheck className="w-3.5 h-3.5 text-blue-500" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="bg-slate-50 border-t border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500 flex items-center space-x-1.5 w-full sm:w-auto">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Meta Graph API v21.0 Active</span>
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-xl border border-slate-200 transition"
            >
              Cancel
            </button>

            {/* Option A: Direct wa.me Web Trigger */}
            <button
              type="button"
              onClick={handleOpenWaMe}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center space-x-1.5 active:scale-95"
              title="Launch chat on WhatsApp Web or mobile app"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in wa.me</span>
            </button>

            {/* Option B: WhatsApp Business Cloud API Webhook */}
            <button
              type="button"
              onClick={handleSendCloudAPI}
              disabled={isSendingCloud}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center space-x-1.5 active:scale-95 disabled:opacity-50"
              title="Dispatch via Meta Cloud API and log interaction history"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSendingCloud ? 'Dispatching...' : 'Send Cloud API'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatsAppMessageModal;
