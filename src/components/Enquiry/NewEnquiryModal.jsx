import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, PlusCircle, User, Phone, Mail, Calendar } from 'lucide-react';
import { INDIAN_STATES_AND_DISTRICTS, INDIAN_STATES } from '../../data/indianLocations';
import { QuotationPDFModal } from '../Quotation/QuotationPDFModal';
import { getIndiaDateString } from '../../utils/dateUtils';

export const NewEnquiryModal = ({ isOpen, onClose, onMakeClient }) => {
  const { addEnquiry, catalogProducts = [], refreshCatalogProducts, employees = [], leadSources = [], currentUser = {} } = useApp();

  const [formData, setFormData] = useState({
    companyName: '',
    customerName: '',
    phone: '',
    email: '',
    leadSource: 'Direct Website',
    state: 'Tamil Nadu',
    district: 'Chennai',
    area: '',
    productCatalogId: '',
    nextFollowUpDate: getIndiaDateString(3),
    projectName: '',
    projectRemark: '',
    totalBranches: 1,
    assignedToName: employees[0] ? employees[0].name : (currentUser?.name || 'Administrator')
  });

  const [createdQuoteData, setCreatedQuoteData] = useState(null);
  const [isQuotePDFOpen, setIsQuotePDFOpen] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setProductsLoading(true);
    refreshCatalogProducts().finally(() => {
      if (active) setProductsLoading(false);
    });
    return () => { active = false; };
  }, [isOpen, refreshCatalogProducts]);

  const selectedMasterProduct = catalogProducts.find(product => product.id === formData.productCatalogId);
  const leadSourceOptions = [...new Set([
    'Direct Website',
    ...(Array.isArray(leadSources) ? leadSources.map(source => typeof source === 'string' ? source : source?.name) : [])
  ].filter(Boolean))];

  if (!isOpen && !isQuotePDFOpen) return null;

  const handleStateChange = (selectedState) => {
    const availableDistricts = INDIAN_STATES_AND_DISTRICTS[selectedState] || [];
    setFormData({
      ...formData,
      state: selectedState,
      district: availableDistricts[0] || ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.companyName.trim() || !formData.customerName.trim() || !formData.phone.trim()) {
      alert('Please fill all required fields: Company Name, Contact Person, and Mobile Phone.');
      return;
    }

    const selectedProduct = catalogProducts.find(product => product.id === formData.productCatalogId);
    if (!selectedProduct) {
      alert('Please select an available product from the Master Catalog.');
      return;
    }

    const quotationVal = Number(formData.quotationValue) || Number(selectedProduct.basePrice) || 0;
    const selectedProductAmc = selectedProduct.defaultAmcType === 'amount'
      ? Number(selectedProduct.defaultAmc) || 0
      : Math.round(quotationVal * (Number(selectedProduct.defaultAmc) || 0) / 100);
    const amcVal = Number(formData.amcValue) || selectedProductAmc;

    setIsSaving(true);
    const newEnq = await addEnquiry({
      ...formData,
      productCatalogId: selectedProduct.id,
      projectName: selectedProduct.productName,
      interestedProduct: selectedProduct.productName,
      totalBranches: Number(formData.totalBranches) || 1,
      quotationValue: quotationVal,
      amcValue: amcVal,
      budget: quotationVal,
      notes: formData.projectRemark,
      status: 'New'
    });
    setIsSaving(false);
    if (!newEnq) return;

    // Automatically trigger Instant Auto Quotation modal
    setCreatedQuoteData(newEnq);
    setIsQuotePDFOpen(true);
  };

  const handleCloseAll = () => {
    if (isSaving) return;
    setIsQuotePDFOpen(false);
    setCreatedQuoteData(null);
    setFormData({
      companyName: '', customerName: '', phone: '', email: '', leadSource: 'Direct Website', state: 'Tamil Nadu', district: 'Chennai', area: '',
      productCatalogId: '', nextFollowUpDate: getIndiaDateString(3),
      projectName: '', projectRemark: '', totalBranches: 1,
      assignedToName: employees[0] ? employees[0].name : (currentUser?.name || 'Administrator')
    });
    onClose();
  };

  const handleRecordAdvance = (enquiry) => {
    if (!enquiry || isSaving) return;
    handleCloseAll();
    onMakeClient?.(enquiry);
  };

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-xs animate-in fade-in duration-200 sm:p-4">
          <div className="flex max-h-[calc(100dvh-1.5rem)] min-h-0 w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[calc(100dvh-2rem)]">
            <div className="relative bg-gradient-to-r from-[#1768bc] via-[#1479bb] to-[#123b68] border-b-2 border-[#f39a0d] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <PlusCircle className="w-5 h-5 text-[#ffc15a]" />
                <div>
                  <h3 className="font-bold text-base">New CRM Lead / Enquiry Entry</h3>
                  <p className="text-[11px] text-blue-100">Includes Instant Auto Quotation generator upon saving</p>
                </div>
              </div>
              <button 
                onClick={handleCloseAll}
                className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-6 text-xs space-y-4">
              {/* Section 1: Client & Contact Info */}
              <div>
                <span className="text-[11px] font-bold text-[#1768bc] uppercase tracking-wider flex items-center space-x-1 mb-2">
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
                      placeholder="e.g. Apex Healthcare Ltd"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 outline-none transition"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Contact Person *</label>
                    <input
                      type="text"
                      value={formData.customerName}
                      onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                      required
                      placeholder="e.g. Dr. Karthik Ramanathan"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 outline-none transition"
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
                      placeholder="+91 98401 23456"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 outline-none transition font-bold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="contact@apexhealth.in"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 outline-none transition font-mono"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <label className="block font-semibold text-slate-700 mb-1">Lead Source</label>
                  <select
                    value={formData.leadSource}
                    onChange={(event) => setFormData({ ...formData, leadSource: event.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 transition"
                  >
                    {leadSourceOptions.map(source => <option key={source} value={source}>{source}</option>)}
                  </select>
                </div>
              </div>

              {/* Section 2: Address Details with Indian States & Districts Dropdowns */}
              <div className="pt-2 border-t border-slate-100">
                <span className="text-[11px] font-bold text-[#1768bc] uppercase tracking-wider flex items-center space-x-1 mb-2">
                  <span>2. State & District / City Dropdowns</span>
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">State *</label>
                    <select
                      value={formData.state}
                      onChange={(e) => handleStateChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 transition"
                    >
                      {INDIAN_STATES.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">District / City *</label>
                    <select
                      value={formData.district}
                      onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 transition"
                    >
                      {(INDIAN_STATES_AND_DISTRICTS[formData.state] || []).map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Area / Locality</label>
                    <input
                      type="text"
                      value={formData.area}
                      onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                      placeholder="Guindy IT Corridor"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 outline-none transition"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Project & Follow-up Details */}
              <div className="pt-2 border-t border-slate-100">
                <span className="text-[11px] font-bold text-[#1768bc] uppercase tracking-wider flex items-center space-x-1 mb-2">
                  <span>3. Project Scope & Commercials</span>
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Project Name / Software Suite *</label>
                    <select
                      value={formData.productCatalogId}
                      required
                      disabled={productsLoading || !catalogProducts.length}
                      onChange={(e) => {
                        const selectedProduct = catalogProducts.find(product => product.id === e.target.value);
                        if (!selectedProduct) return;
                        const productPrice = Number(selectedProduct.basePrice) || 0;
                        const productAmc = selectedProduct.defaultAmcType === 'amount'
                          ? Number(selectedProduct.defaultAmc) || 0
                          : Math.round(productPrice * (Number(selectedProduct.defaultAmc) || 0) / 100);
                        setFormData(previous => ({
                          ...previous,
                          productCatalogId: selectedProduct.id,
                          projectName: selectedProduct.productName,
                          quotationValue: String(productPrice),
                          amcValue: String(productAmc)
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 transition"
                    >
                      <option value="">{productsLoading ? 'Loading Master Catalog…' : catalogProducts.length ? 'Select a product' : 'No products in Master Catalog'}</option>
                      {catalogProducts.map(product => (
                        <option key={product.id} value={product.id}>{product.productName}</option>
                      ))}
                    </select>
                    {selectedMasterProduct && (
                      <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-[11px]">
                        <div><span className="text-slate-500">Master Base Price</span><p className="mt-0.5 font-bold text-slate-900">₹{Number(selectedMasterProduct.basePrice || 0).toLocaleString('en-IN')}</p></div>
                        <div><span className="text-slate-500">Default Annual AMC</span><p className="mt-0.5 font-bold text-slate-900">{selectedMasterProduct.defaultAmcType === 'amount' ? `₹${Number(selectedMasterProduct.defaultAmc || 0).toLocaleString('en-IN')}` : `${Number(selectedMasterProduct.defaultAmc || 0)}% (₹${Math.round((Number(selectedMasterProduct.basePrice) || 0) * (Number(selectedMasterProduct.defaultAmc) || 0) / 100).toLocaleString('en-IN')})`}</p></div>
                      </div>
                    )}
                    {!productsLoading && !catalogProducts.length && <p className="mt-1 text-[11px] text-amber-700">Add a product in Master → Product Catalog, then reopen this enquiry form.</p>}
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Branches</label>
                    <input
                      type="number"
                      min="1"
                      value={formData.totalBranches}
                      onChange={(e) => setFormData({ ...formData, totalBranches: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 transition font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 [&>div:nth-child(-n+2)]:hidden">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Quotation Value (₹)</label>
                    <input
                      type="number"
                      value={formData.quotationValue}
                      onChange={(e) => setFormData({ ...formData, quotationValue: e.target.value })}
                      placeholder="e.g. 450000"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 transition font-mono font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Annual AMC (₹)</label>
                    <input
                      type="number"
                      value={formData.amcValue}
                      onChange={(e) => setFormData({ ...formData, amcValue: e.target.value })}
                      placeholder="e.g. 65000"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 transition font-mono font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Next Follow-Up</label>
                    <input
                      type="date"
                      value={formData.nextFollowUpDate}
                      onChange={(e) => setFormData({ ...formData, nextFollowUpDate: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 transition font-mono"
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <label className="block font-semibold text-slate-700 mb-1">Requirement Notes</label>
                  <textarea
                    value={formData.projectRemark}
                    onChange={(e) => setFormData({ ...formData, projectRemark: e.target.value })}
                    rows={2}
                    placeholder="Specific modules requested, delivery targets..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#1768bc]/15 transition"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={handleCloseAll}
                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || productsLoading || !catalogProducts.length}
                    className="px-5 py-2 font-bold text-white bg-[#1768bc] hover:bg-[#12579f] rounded-xl shadow-xs transition flex items-center space-x-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f39a0d] focus-visible:ring-offset-2"
                  >
                    <PlusCircle className="w-4 h-4 text-[#ffc15a]" />
                    <span>{isSaving ? 'Saving Enquiry…' : 'Save & Generate Quote'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Instant Auto Quotation Modal */}
      <QuotationPDFModal
        isOpen={isQuotePDFOpen}
        onClose={handleCloseAll}
        quotationData={createdQuoteData}
        onRecordAdvance={handleRecordAdvance}
      />
    </>
  );
};
