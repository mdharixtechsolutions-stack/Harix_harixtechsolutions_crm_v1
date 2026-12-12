import React, { useEffect, useMemo, useState } from 'react';
import { Building2, CreditCard, X } from 'lucide-react';

const paymentModes = ['UPI / QR', 'Bank Transfer NEFT/RTGS', 'Cheque', 'Cash'];

export const ConversionModal = ({ isOpen, enquiry, productMasters = [], settings = {}, onClose, onConfirm, isSaving = false }) => {
	const selectedProduct = useMemo(() => {
		const productName = enquiry?.interestedProduct || enquiry?.projectName || '';
		return productMasters.find(product => product.productName?.toLowerCase() === productName.toLowerCase());
	}, [enquiry, productMasters]);

	const [softwarePrice, setSoftwarePrice] = useState('');
	const [branchCount, setBranchCount] = useState(1);
	const [amcMode, setAmcMode] = useState('percent');
	const [amcValue, setAmcValue] = useState('15');
	const [advanceAmount, setAdvanceAmount] = useState('0');
	const [paymentMode, setPaymentMode] = useState(paymentModes[0]);
	const [paymentReference, setPaymentReference] = useState('');
	const [invoiceType, setInvoiceType] = useState('gst');

	useEffect(() => {
		if (!isOpen || !enquiry) return;
		const initialPrice = selectedProduct?.basePrice || enquiry.quotationValue || enquiry.budget || 0;
		setSoftwarePrice(String(initialPrice));
		setBranchCount(String(Math.max(1, Number(enquiry.totalBranches) || 1)));
		setAmcMode(selectedProduct?.defaultAmcType === 'amount' ? 'amount' : 'percent');
		setAmcValue(String(selectedProduct?.defaultAmc ?? 15));
		setAdvanceAmount('0');
		setPaymentMode(paymentModes[0]);
		setPaymentReference('');
		setInvoiceType('gst');
	}, [isOpen, enquiry, selectedProduct]);

	if (!isOpen || !enquiry) return null;

	const parsedPrice = Number(softwarePrice) || 0;
	const parsedAmc = Number(amcValue) || 0;
	const calculatedAmc = amcMode === 'percent' ? Math.round(parsedPrice * parsedAmc / 100) : parsedAmc;
	const parsedAdvance = Number(advanceAmount) || 0;
	const isGst = invoiceType === 'gst';
	const isInterState = (enquiry.state || 'Tamil Nadu').toLowerCase() !== String(settings.state || 'Tamil Nadu').toLowerCase();
	const gstAmount = isGst ? Math.round(parsedPrice * 0.18) : 0;
	const cgstAmount = isGst && !isInterState ? Math.round(parsedPrice * 0.09) : 0;
	const sgstAmount = cgstAmount;
	const igstAmount = isGst && isInterState ? gstAmount : 0;
	const invoiceTotal = parsedPrice + calculatedAmc + gstAmount;
	const balanceAmount = invoiceTotal - parsedAdvance;
	const invoiceBalance = invoiceTotal - parsedAdvance;

	const handleSubmit = (event) => {
		event.preventDefault();
		if (parsedPrice <= 0 || !Number.isInteger(Number(branchCount)) || Number(branchCount) < 1 || parsedAdvance < 0 || parsedAdvance > invoiceTotal) {
			window.alert('Enter a valid software price, branch count, and advance no greater than the invoice total.');
			return;
		}
		onConfirm({
			softwarePrice: parsedPrice,
			branchCount: Number(branchCount),
			amcMode,
			amcValue: parsedAmc,
			amcAmount: calculatedAmc,
			advanceAmount: parsedAdvance,
			balanceAmount,
			invoiceBalance,
			invoiceType,
			isGst,
			isInterState,
			gstAmount,
			cgstAmount,
			sgstAmount,
			igstAmount,
			paymentMode,
			paymentReference: paymentReference.trim()
		});
	};

	return (
		<div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-6" role="presentation">
			<section className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_-20px_rgba(15,23,42,0.45)]" role="dialog" aria-modal="true" aria-labelledby="deal-finalization-title">
				<header className="flex shrink-0 items-center justify-between border-b-2 border-orange-400 bg-white px-5 py-4 sm:px-7">
					<div className="flex items-center gap-3">
						{/* <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><Building2 className="h-5 w-5" /></span> */}
						<div>
							<h2 id="deal-finalization-title" className="text-lg font-bold tracking-tight text-slate-900">Deal Finalization & Conversion</h2>
							<p className="mt-0.5 text-sm text-slate-500">Review commercial terms before client onboarding.</p>
						</div>
					</div>
					<button type="button" onClick={onClose} disabled={isSaving} className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900" aria-label="Close conversion modal"><X className="h-5 w-5" /></button>
				</header>

				<form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col text-sm">
					<div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-7">
					<div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
						<div><p className="text-[10px] font-bold uppercase text-slate-500">Company</p><p className="mt-1 font-semibold text-slate-900">{enquiry.companyName || 'Enterprise Client'}</p></div>
						<div><p className="text-[10px] font-bold uppercase text-slate-500">Contact</p><p className="mt-1 font-semibold text-slate-900">{enquiry.customerName || 'Contact Representative'}</p><p className="text-slate-500">{enquiry.phone || '-'}{enquiry.email ? ` · ${enquiry.email}` : ''}</p></div>
						<div className="border-t border-slate-200 pt-3 sm:col-span-1 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0"><p className="text-[10px] font-bold uppercase text-slate-500">Product</p><p className="mt-1 font-semibold text-slate-900">{selectedProduct?.productName || enquiry.interestedProduct || enquiry.projectName || 'Software Suite'}</p></div>
					</div>

					<div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
						<label className="space-y-1 font-semibold text-slate-700">Software Price (Base Deal Value ₹)
							<input type="number" min="0" step="1" required value={softwarePrice} onChange={event => setSoftwarePrice(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-normal text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
						</label>
						<label className="space-y-1 font-semibold text-slate-700">Branch Count / License Units
							<input type="number" min="1" step="1" required value={branchCount} onChange={event => setBranchCount(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-normal text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
						</label>
						<div className="space-y-1 font-semibold text-slate-700">AMC Amount (₹ / %)
							<div className="flex gap-2">
								<select value={amcMode} onChange={event => setAmcMode(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-2 font-normal outline-none focus:border-blue-500" aria-label="AMC calculation mode">
									<option value="percent">Percent</option><option value="amount">Amount</option>
								</select>
								<input type="number" min="0" step="0.01" value={amcValue} onChange={event => setAmcValue(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-blue-500" />
							</div>
							<p className="font-normal text-slate-500">Calculated AMC: ₹{calculatedAmc.toLocaleString('en-IN')}</p>
						</div>
						<label className="space-y-1 font-semibold text-slate-700">Advance Amount Received (₹)
							<input type="number" min="0" max={invoiceTotal} step="1" required value={advanceAmount} onChange={event => setAdvanceAmount(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-blue-500" />
						</label>
						<div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 sm:col-span-2">
							<p className="font-semibold text-blue-900">Balance Amount (₹)</p>
							<p className="mt-1 font-mono text-lg font-bold text-blue-800">₹{balanceAmount.toLocaleString('en-IN')}</p>
							<p className="text-[10px] text-blue-700">Invoice Total − Advance Received</p>
						</div>
						<fieldset className="space-y-2 sm:col-span-2">
							<legend className="font-semibold text-slate-700">Invoice Type</legend>
							<div className="grid gap-2 sm:grid-cols-2">
								<label className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 ${isGst ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white'}`}>
									<input type="radio" name="invoiceType" value="gst" checked={isGst} onChange={() => setInvoiceType('gst')} className="mt-0.5 accent-blue-600" />
									<span><strong className="block text-slate-900">GST Invoice (18%)</strong><span className="text-[10px] text-slate-500">{isInterState ? `IGST: ₹${igstAmount.toLocaleString('en-IN')}` : `CGST: ₹${cgstAmount.toLocaleString('en-IN')} · SGST: ₹${sgstAmount.toLocaleString('en-IN')}`}</span></span>
								</label>
								<label className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 ${!isGst ? 'border-amber-500 bg-amber-50' : 'border-slate-200 bg-white'}`}>
									<input type="radio" name="invoiceType" value="non-gst" checked={!isGst} onChange={() => setInvoiceType('non-gst')} className="mt-0.5 accent-amber-500" />
									<span><strong className="block text-slate-900">Non-GST Commercial Bill</strong><span className="text-[10px] text-slate-500">No tax breakdown</span></span>
								</label>
							</div>
							<p className="text-right font-semibold text-slate-800">Invoice Total: ₹{invoiceTotal.toLocaleString('en-IN')} · Balance Due: ₹{invoiceBalance.toLocaleString('en-IN')}</p>
						</fieldset>
						<label className="space-y-1 font-semibold text-slate-700">Payment Mode
							<select value={paymentMode} onChange={event => setPaymentMode(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal outline-none focus:border-blue-500">
								{paymentModes.map(mode => <option key={mode} value={mode}>{mode}</option>)}
							</select>
						</label>
						<label className="space-y-1 font-semibold text-slate-700">Payment Reference / UTR No. <span className="font-normal text-slate-400">(Optional)</span>
							<input type="text" value={paymentReference} onChange={event => setPaymentReference(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-blue-500" />
						</label>
					</div>

					</div>

					<footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
						<button type="button" onClick={onClose} disabled={isSaving} className="rounded-lg border border-slate-300 px-4 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50">Cancel</button>
						<button type="submit" disabled={isSaving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 font-bold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-700/20 disabled:cursor-wait disabled:opacity-60"><CreditCard className="h-4 w-4" />{isSaving ? 'Converting...' : 'Confirm & Convert to Active Client'}</button>
					</footer>
				</form>
			</section>
		</div>
	);
};

export default ConversionModal;
