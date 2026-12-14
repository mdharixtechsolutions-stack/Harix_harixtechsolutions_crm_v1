import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Settings as SettingsIcon, 
  Building2, 
  Receipt, 
  Mail, 
  Phone, 
  Globe, 
  Save, 
  RefreshCw, 
  CheckCircle,
  Shield,
  FileText,
  CreditCard,
  Landmark,
  Eye,
  Check,
  MessageCircle,
  Share2,
  Sparkles,
  ExternalLink,
  Copy,
  Zap,
  Radio,
  Send,
  Webhook,
  ImagePlus
} from 'lucide-react';
import defaultCompanyLogo from '../../assets/logo.jpeg';

export const Settings = () => {
  const { 
    settings = {}, 
    saveSettings,
    appDataLoadedForUser,
    appDataLoadErrorForUser,
    currentUser,
    showToast, 
    addInboundMetaLead, 
    activeSubTab,
    enquiries = [],
    customers = [],
    tasks = [],
    employees = [],
    vouchers = [],
    attendance = [],
    ledgers = [],
    invoices = [],
    receipts = [],
    quotations = [],
    followUps = [],
    amcContracts = [],
    productMasters = [],
    products = [],
    leaveRequests = [],
    softwareTypes = [],
    softwareGroups = [],
    leadSources = [],
    industries = [],
    departments = []
  } = useApp();

  const [formData, setFormData] = useState({
    companyName: settings?.companyName || 'Harix Tech Solutions Pvt. Ltd.',
    companyLogo: settings?.companyLogo || '',
    tagline: settings?.tagline || 'Enterprise Software Engineering & 360 Cloud Ecosystem',
    address: settings?.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045',
    phone: settings?.phone || '+91 98400 12345',
    email: settings?.email || 'contact@harixtech.com',
    website: settings?.website || 'https://harixtech.com',
    gstin: settings?.gstin || '',
    state: settings?.state || 'Tamil Nadu',
    stateCode: settings?.stateCode || '33',
    bankName: settings?.bankName || '',
    accountName: settings?.accountName || '',
    accountNumber: settings?.accountNumber || settings?.accountNo || '',
    ifscCode: settings?.ifscCode || '',
    branch: settings?.branch || '',
    upiId: settings?.upiId || '',
    quotationTerms: settings?.quotationTerms || `1. Commercial Validity: This proposal is valid for 30 calendar days from the date of issuance.
2. Payment Milestone Schedule: 40% Advance on PO signoff, 40% upon UAT milestone delivery, 20% on final Go-Live deployment.
3. Annual Maintenance Contract (AMC): 1st Year Platinum AMC complimentary with 24x7 SLA support, emergency patch updates, and automated cloud backup.
4. Server & Infrastructure: Cloud hosting on high-performance isolated VPC; client responsible for external third-party SMS/WhatsApp gateway charges.
5. Intellectual Property: Source code and bespoke configuration will be licensed to the client upon full milestone settlement.`,
    invoiceTerms: settings?.invoiceTerms || `1. Payment due within 15 calendar days from the invoice date.
2. Payment method and bank details will be shown after company payment settings are configured.
3. Applicable statutory terms are subject to the signed agreement and relevant law.`,
    // Meta & WhatsApp Cloud API Configurations
    whatsappAccessToken: settings?.whatsappAccessToken || '',
    whatsappPhoneNumberId: settings?.whatsappPhoneNumberId || '',
    whatsappBusinessAccountId: settings?.whatsappBusinessAccountId || '',
    whatsappSenderNumber: settings?.whatsappSenderNumber || '',
    metaWebhookVerifyToken: settings?.metaWebhookVerifyToken || '',
    metaWebhookUrl: settings?.metaWebhookUrl || '',
    metaAppId: settings?.metaAppId || '',
    metaPageId: settings?.metaPageId || '',
    metaAutoSyncLeads: settings?.metaAutoSyncLeads !== false
  });

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [testLeadLoading, setTestLeadLoading] = useState(false);
  const companyLogoInputRef = useRef(null);

  useEffect(() => {
    if (!currentUser?.id || appDataLoadedForUser !== currentUser.id) return;
    setFormData(previous => ({ ...previous, ...settings }));
  }, [settings, currentUser?.id, appDataLoadedForUser]);

  const handleCompanyLogoUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast?.({ title: 'Invalid logo file', message: 'Choose a PNG, JPG, or WebP image.', type: 'error' });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast?.({ title: 'Logo file is too large', message: 'Choose an image smaller than 8 MB.', type: 'error' });
      return;
    }

    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, 600 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        showToast?.({ title: 'Logo upload failed', message: 'Could not process this image.', type: 'error' });
        return;
      }
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      setFormData(prev => ({ ...prev, companyLogo: canvas.toDataURL('image/jpeg', 0.88) }));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      showToast?.({ title: 'Logo upload failed', message: 'Choose a valid image file.', type: 'error' });
    };
    image.src = objectUrl;
  };

  // Determine active view section from activeSubTab (controlled via Sidebar dropdown)
  const currentSection = (!activeSubTab || activeSubTab === 'settings-profile') ? 'profile' :
                         (activeSubTab === 'settings-tax' || activeSubTab === 'settings-taxation') ? 'taxation' :
                         (activeSubTab === 'settings-terms') ? 'terms' :
                         (activeSubTab === 'settings-whatsapp') ? 'whatsapp' :
                         (activeSubTab === 'settings-backup') ? 'backup' : 'profile';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSavedSuccess(false);
    const result = await saveSettings({
      ...formData,
      accountNo: formData.accountNumber
    });
    if (!result?.success) {
      showToast?.({ title: 'Settings were not saved', message: result?.message || 'Database save failed. Please try again.', type: 'error' });
      return;
    }
    setSavedSuccess(true);
    if (showToast) {
      showToast({
        title: 'Organization Settings Updated',
        message: 'Settings saved to the database successfully.',
        type: 'success'
      });
    }
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleTestMetaLead = () => {
    setTestLeadLoading(true);
    setTimeout(async () => {
      const sampleCampaigns = ['Facebook Hospital ERP Ad 2026', 'Instagram SaaS Clinic Ad', 'Meta Enterprise Cloud Leadgen'];
      const randomCampaign = sampleCampaigns[Math.floor(Math.random() * sampleCampaigns.length)];
      await addInboundMetaLead({
        companyName: `Apollo Care Labs ${Math.floor(10 + Math.random() * 90)}`,
        customerName: `Dr. Swaminathan ${Math.floor(1 + Math.random() * 9)}`,
        phone: `+91 98400 ${Math.floor(10000 + Math.random() * 90000)}`,
        email: `contact.apollo${Math.floor(10 + Math.random() * 90)}@gmail.com`,
        projectName: '',
        campaignName: randomCampaign,
        quotationValue: 240000,
        amcValue: 36000
      });
      setTestLeadLoading(false);
    }, 600);
  };

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(formData.metaWebhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const handleDownloadBackupJSON = () => {
    const backupData = {
      backupDate: new Date().toISOString(),
      version: '2026.1.0',
      company: formData.companyName,
      data: {
        settings: Object.fromEntries(Object.entries(settings).filter(([key]) => !/token|verify|secret|password/i.test(key))),
        enquiries,
        customers,
        tasks,
        employees,
        vouchers,
        attendance,
        ledgers,
        invoices,
        receipts,
        quotations,
        followUps,
        amcContracts,
        productMasters,
        products,
        leaveRequests,
        softwareTypes,
        softwareGroups,
        leadSources,
        industries,
        departments
      }
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `Harix_CRM_Backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="w-full space-y-4 min-w-0 pb-8">
      {/* Header */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-blue-600 text-xs font-semibold uppercase tracking-wider mb-1">
            <SettingsIcon className="w-4 h-4" />
            <span>Master Enterprise Configuration</span>
          </div>
          <h1 className="text-lg md:text-xl font-bold text-slate-900">
            {currentSection === 'profile' && 'Company Profile & Branding'}
            {currentSection === 'taxation' && 'Taxation & Bank Details'}
            {currentSection === 'terms' && 'Quotation & Invoice Terms & Conditions'}
            {currentSection === 'whatsapp' && 'Meta & WhatsApp Cloud API Configurations'}
            {currentSection === 'backup' && 'System Backup & Reset'}
          </h1>
          <p className="text-xs text-slate-500">
            {currentSection === 'profile' && 'Configure official corporate identity, addresses, and print header details'}
            {currentSection === 'taxation' && 'Manage GSTIN statutory details and configured company settlement accounts'}
            {currentSection === 'terms' && 'Dynamic commercial clauses and remittance instructions for PDF proposals and invoices'}
            {currentSection === 'whatsapp' && 'Configure Meta integration details. Message delivery requires a backend integration.'}
            {currentSection === 'backup' && 'Export saved application records and view database loading status'}
          </p>
        </div>
        {savedSuccess && (
          <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center space-x-1.5 animate-in fade-in">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>Settings Saved Successfully!</span>
          </span>
        )}
      </div>

      {/* Main Settings Form without inner tabs (controlled strictly via Sidebar dropdown) */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION 1: Company Profile & Branding */}
        {currentSection === 'profile' && (
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 text-xs">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <Building2 className="w-4 h-4 text-blue-600" />
              <h2 className="font-bold text-sm text-slate-900">Official Company Profile (Printed on PDF Headers)</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Company Legal Name *</label>
                <input
                  type="text"
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Brand Tagline</label>
                <input
                  type="text"
                  value={formData.tagline}
                  onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 sm:flex-row sm:items-center">
              <img src={formData.companyLogo || defaultCompanyLogo} alt="Company logo preview" className="h-20 w-20 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-800">Company Logo for Staff Documents</p>
                <p className="mt-0.5 text-[11px] text-slate-500">This logo appears in offer letters, appointment letters, experience certificates, and downloaded PDFs.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => companyLogoInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-100">
                    <ImagePlus className="h-3.5 w-3.5" /> Upload Company Logo
                  </button>
                  {formData.companyLogo && <button type="button" onClick={() => setFormData(prev => ({ ...prev, companyLogo: '' }))} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-white hover:text-rose-600">Use Default Logo</button>}
                </div>
                <input ref={companyLogoInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleCompanyLogoUpload} className="hidden" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Corporate Phone *</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Corporate Email *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Website URL *</label>
                <input
                  type="url"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs font-mono text-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Registered Corporate Address *</label>
              <textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                rows={3}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs leading-relaxed"
              />
            </div>
          </div>
        )}

        {/* SECTION 2: Taxation & Bank Details */}
        {currentSection === 'taxation' && (
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 text-xs">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <Landmark className="w-4 h-4 text-emerald-600" />
              <h2 className="font-bold text-sm text-slate-900">GST Registration & Official Bank Account Details</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Company GSTIN / Tax ID *</label>
                <input
                  type="text"
                  value={formData.gstin}
                  onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-xs font-mono font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">State Name</label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">State GST Code</label>
                <input
                  type="text"
                  value={formData.stateCode}
                  onChange={(e) => setFormData({ ...formData, stateCode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-xs font-mono"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <h3 className="font-bold text-slate-800 mb-3 text-xs flex items-center space-x-1.5">
                <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                <span>Primary Bank Account for Customer Invoices & Remittances</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bank Name</label>
                  <input
                    type="text"
                    value={formData.bankName}
                    onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Beneficiary Account Name</label>
                  <input
                    type="text"
                    value={formData.accountName}
                    onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Current Account Number *</label>
                  <input
                    type="text"
                    value={formData.accountNumber}
                    onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs font-mono font-bold text-blue-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">IFSC Code *</label>
                  <input
                    type="text"
                    value={formData.ifscCode}
                    onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value.toUpperCase() })}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Branch Name</label>
                  <input
                    type="text"
                    value={formData.branch}
                    onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Corporate UPI ID</label>
                  <input
                    type="text"
                    value={formData.upiId}
                    onChange={(e) => setFormData({ ...formData, upiId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-xs font-mono text-emerald-600"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 3: Quotation & Invoice Terms & Conditions */}
        {currentSection === 'terms' && (
          <div className="space-y-6">
            {/* Quotation Terms */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <h2 className="font-bold text-sm text-slate-900">Default Commercial Quotation Terms & Conditions</h2>
                </div>
                <span className="text-[11px] text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full font-semibold border border-blue-200">
                  Injected into All Quotation PDFs
                </span>
              </div>

              <textarea
                value={formData.quotationTerms}
                onChange={(e) => setFormData({ ...formData, quotationTerms: e.target.value })}
                rows={6}
                className="w-full p-4 rounded-2xl border border-slate-300 focus:border-blue-500 outline-none text-xs font-mono text-slate-800 leading-relaxed bg-slate-50/50"
                placeholder="Enter quotation clauses (one per line)..."
              />

              <div className="bg-blue-50/60 border border-blue-200/80 rounded-2xl p-4">
                <h4 className="font-bold text-blue-900 text-xs mb-2 flex items-center space-x-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live Quotation PDF Preview of Terms:</span>
                </h4>
                <div className="bg-white p-3.5 rounded-xl border border-blue-100 text-[11px] text-slate-700 whitespace-pre-line leading-relaxed font-sans shadow-2xs">
                  {formData.quotationTerms || 'No terms specified.'}
                </div>
              </div>
            </div>

            {/* Invoice Payment Terms */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  <h2 className="font-bold text-sm text-slate-900">Default Invoice Payment Terms & Remittance Clauses</h2>
                </div>
                <span className="text-[11px] text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full font-semibold border border-emerald-200">
                  Injected into All Invoices
                </span>
              </div>

              <textarea
                value={formData.invoiceTerms}
                onChange={(e) => setFormData({ ...formData, invoiceTerms: e.target.value })}
                rows={6}
                className="w-full p-4 rounded-2xl border border-slate-300 focus:border-emerald-500 outline-none text-xs font-mono text-slate-800 leading-relaxed bg-slate-50/50"
                placeholder="Enter invoice terms and payment directions..."
              />

              <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-4">
                <h4 className="font-bold text-emerald-900 text-xs mb-2 flex items-center space-x-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live Invoice PDF Preview of Terms:</span>
                </h4>
                <div className="bg-white p-3.5 rounded-xl border border-emerald-100 text-[11px] text-slate-700 whitespace-pre-line leading-relaxed font-sans shadow-2xs">
                  {formData.invoiceTerms || 'No terms specified.'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 4: Meta & WhatsApp Cloud API Configurations */}
        {currentSection === 'whatsapp' && (
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <h2 className="font-bold text-sm text-slate-900">Meta Graph API & WhatsApp Cloud API Configurations</h2>
              </div>
              <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-bold border border-emerald-200 flex items-center space-x-1">
                <Sparkles className="w-3 h-3 text-emerald-500" />
                <span>Meta WABA Ready (2026)</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Permanent Meta Access Token (System User) *</label>
                <input
                  type="password"
                  value={formData.whatsappAccessToken}
                  onChange={(e) => setFormData({ ...formData, whatsappAccessToken: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-xs font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">WhatsApp Phone Number ID *</label>
                <input
                  type="text"
                  value={formData.whatsappPhoneNumberId}
                  onChange={(e) => setFormData({ ...formData, whatsappPhoneNumberId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">WhatsApp Business Account ID (WABA) *</label>
                <input
                  type="text"
                  value={formData.whatsappBusinessAccountId}
                  onChange={(e) => setFormData({ ...formData, whatsappBusinessAccountId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-xs font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Registered Sender Phone Number</label>
                <input
                  type="text"
                  value={formData.whatsappSenderNumber}
                  onChange={(e) => setFormData({ ...formData, whatsappSenderNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-xs font-mono font-bold text-emerald-700"
                />
              </div>
            </div>

            {/* Webhook & Lead Sync */}
            <div className="bg-emerald-50/50 border border-emerald-200/80 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-900 flex items-center space-x-1.5">
                  <Webhook className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Meta Lead Ads Webhook Endpoint</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyWebhook}
                  className="text-[11px] text-emerald-700 hover:text-emerald-900 font-semibold flex items-center space-x-1 bg-white px-2 py-1 rounded-lg border border-emerald-300 shadow-2xs"
                >
                  {copiedWebhook ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedWebhook ? 'Copied!' : 'Copy URL'}</span>
                </button>
              </div>

              <div className="bg-white p-2.5 rounded-xl border border-emerald-200 font-mono text-[11px] text-slate-800 break-all">
                {formData.metaWebhookUrl}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="autoSyncCheck"
                    checked={formData.metaAutoSyncLeads}
                    onChange={(e) => setFormData({ ...formData, metaAutoSyncLeads: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="autoSyncCheck" className="font-semibold text-slate-700 cursor-pointer">
                    Auto-ingest inbound Facebook / Instagram leads directly into CRM
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleTestMetaLead}
                  disabled={testLeadLoading}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-[11px] flex items-center space-x-1.5 transition shadow-2xs"
                >
                  <Zap className="w-3 h-3" />
                  <span>{testLeadLoading ? 'Simulating Lead...' : 'Simulate Meta Lead Entry'}</span>
                </button>
              </div>
            </div>

            {/* Test WhatsApp Dispatch */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="w-full sm:w-auto">
                <h4 className="font-bold text-slate-800 text-xs">WhatsApp Cloud Message</h4>
                <p className="text-[11px] text-slate-500">Server-side Meta Cloud API delivery is not configured, so live tests are unavailable.</p>
              </div>

              <div className="flex items-center space-x-2 w-full sm:w-auto">
                <button
                  type="button"
                  disabled
                  className="px-3 py-1.5 bg-slate-300 text-white font-bold rounded-xl text-xs flex items-center space-x-1.5 cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Not Connected</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 5: System Backup & Reset */}
        {currentSection === 'backup' && (
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <RefreshCw className="w-4 h-4 text-blue-600" />
                <h2 className="font-bold text-sm text-slate-900">System Database Backup & Maintenance</h2>
              </div>
              <span className="text-[11px] text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full font-bold border border-blue-200">
                Storage: LocalStorage & MySQL Engine
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div className="text-[11px] uppercase font-bold text-slate-400">Total CRM Records</div>
                <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">{enquiries.length + customers.length + tasks.length + vouchers.length + employees.length + attendance.length + ledgers.length + invoices.length + receipts.length + quotations.length + followUps.length + amcContracts.length + productMasters.length + products.length}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Loaded CRM, HRMS, Accounting & Catalog records</div>
              </div>
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div className="text-[11px] uppercase font-bold text-slate-400">System State Health</div>
                <div className={`text-2xl font-bold mt-1 font-mono ${appDataLoadedForUser === currentUser?.id ? 'text-emerald-600' : 'text-amber-600'}`}>{appDataLoadedForUser === currentUser?.id ? 'Connected' : appDataLoadErrorForUser === currentUser?.id ? 'Load failed' : 'Loading'}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{appDataLoadErrorForUser === currentUser?.id ? 'Database data could not be loaded' : 'Database hydration status'}</div>
              </div>
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div className="text-[11px] uppercase font-bold text-slate-400">Database Engine</div>
                <div className="text-2xl font-bold text-blue-600 mt-1 font-mono">MySQL API</div>
                <div className="text-[11px] text-blue-700 mt-0.5">Version and pool status not exposed</div>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 bg-blue-50/50 p-4 rounded-2xl border border-blue-100">
              <div>
                <h3 className="font-bold text-slate-900 text-xs">Export Full JSON System Backup</h3>
                <p className="text-[11px] text-slate-500">Export records currently loaded in this application. API-only records and passwords are excluded.</p>
              </div>
              <button
                type="button"
                onClick={handleDownloadBackupJSON}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md transition flex items-center space-x-2 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Export System JSON Backup</span>
              </button>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 bg-rose-50/50 p-4 rounded-2xl border border-rose-100">
              <div>
                <h3 className="font-bold text-slate-900 text-xs">Full Database Restore</h3>
                <p className="text-[11px] text-slate-600">Restore is unavailable because the server does not provide a full database reset endpoint.</p>
              </div>
              <button
                type="button"
                disabled
                className="px-4 py-2 bg-slate-300 text-white font-bold rounded-xl text-xs cursor-not-allowed flex items-center space-x-2 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Unavailable</span>
              </button>
            </div>
          </div>
        )}

        {/* Action Bar */}
        <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-slate-500">Database reset is not available.</span>

          <button
            type="submit"
            disabled={appDataLoadedForUser !== currentUser?.id}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-600/20 transition flex items-center space-x-2"
          >
            <Save className="w-4 h-4" />
            <span>{appDataLoadedForUser === currentUser?.id ? 'Save Configuration Settings' : 'Waiting for Database'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export const SettingsView = Settings;
export default Settings;
