import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Mail, Receipt, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportBrandedPDF, exportToCSV, exportToExcel } from '../../utils/exportUtils';

const formatDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const getFinancialQuarters = () => {
  const now = new Date();
  const fiscalStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return [
    { id: 'q1', label: `Q1 Apr-Jun FY${fiscalStartYear}-${String(fiscalStartYear + 1).slice(-2)}`, from: `${fiscalStartYear}-04-01`, to: `${fiscalStartYear}-06-30` },
    { id: 'q2', label: `Q2 Jul-Sep FY${fiscalStartYear}-${String(fiscalStartYear + 1).slice(-2)}`, from: `${fiscalStartYear}-07-01`, to: `${fiscalStartYear}-09-30` },
    { id: 'q3', label: `Q3 Oct-Dec FY${fiscalStartYear}-${String(fiscalStartYear + 1).slice(-2)}`, from: `${fiscalStartYear}-10-01`, to: `${fiscalStartYear}-12-31` },
    { id: 'q4', label: `Q4 Jan-Mar FY${fiscalStartYear}-${String(fiscalStartYear + 1).slice(-2)}`, from: `${fiscalStartYear + 1}-01-01`, to: `${fiscalStartYear + 1}-03-31` }
  ];
};

const getInvoiceTax = (invoice, companyState) => {
  const taxableValue = Number(invoice.taxableAmount ?? invoice.subtotal ?? 0) || 0;
  const isGst = invoice.isGst !== false;
  const isInterState = invoice.isInterState ?? (String(invoice.state || companyState || 'Tamil Nadu').toLowerCase() !== String(companyState || 'Tamil Nadu').toLowerCase());
  const cgst = isGst ? Number(invoice.cgstAmount ?? (!isInterState ? Math.round(taxableValue * 0.09) : 0)) : 0;
  const sgst = isGst ? Number(invoice.sgstAmount ?? (!isInterState ? Math.round(taxableValue * 0.09) : 0)) : 0;
  const igst = isGst ? Number(invoice.igstAmount ?? (isInterState ? Math.round(taxableValue * 0.18) : 0)) : 0;
  const total = Number(invoice.totalAmount) || taxableValue + cgst + sgst + igst;
  return { taxableValue, cgst, sgst, igst, total };
};

export const GSTReportsView = () => {
  const { invoices = [], settings = {} } = useApp();
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const quarters = useMemo(getFinancialQuarters, []);
  const [dateMode, setDateMode] = useState('this-month');
  const [searchTerm, setSearchTerm] = useState('');
  const [quarterId, setQuarterId] = useState(quarters.find(quarter => {
    const today = formatDate(new Date());
    return today >= quarter.from && today <= quarter.to;
  })?.id || 'q1');

  const dateRange = useMemo(() => {
    const now = new Date();
    if (dateMode === 'last-month') {
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return { from: formatDate(lastMonth), to: formatDate(new Date(now.getFullYear(), now.getMonth(), 0)) };
    }
    if (dateMode === 'quarter') {
      const quarter = quarters.find(item => item.id === quarterId) || quarters[0];
      return { from: quarter.from, to: quarter.to };
    }
    return { from: formatDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: formatDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
  }, [dateMode, quarterId, quarters]);

  const reportRows = useMemo(() => safeInvoices
    .filter(invoice => invoice.isGst !== false && (invoice.date || '') >= dateRange.from && (invoice.date || '') <= dateRange.to)
    .filter(invoice => [invoice.invoiceNo, invoice.companyName, invoice.clientName, invoice.customerId, invoice.gstin]
      .some(value => String(value || '').toLowerCase().includes(searchTerm.trim().toLowerCase())))
    .map(invoice => ({ invoice, ...getInvoiceTax(invoice, settings.state) }))
    .sort((a, b) => String(a.invoice.date).localeCompare(String(b.invoice.date))), [safeInvoices, dateRange, settings.state, searchTerm]);

  const totals = reportRows.reduce((sum, row) => ({
    taxableValue: sum.taxableValue + row.taxableValue,
    cgst: sum.cgst + row.cgst,
    sgst: sum.sgst + row.sgst,
    igst: sum.igst + row.igst,
    total: sum.total + row.total
  }), { taxableValue: 0, cgst: 0, sgst: 0, igst: 0, total: 0 });

  const columns = ['Invoice No', 'Invoice Date', 'Client Name', 'GSTIN', 'Taxable Value (INR)', 'CGST (INR)', 'SGST (INR)', 'IGST (INR)', 'Total Invoice Amount (INR)'];
  const exportData = reportRows.map(row => ({
    'Invoice No': row.invoice.invoiceNo || '',
    'Invoice Date': row.invoice.date || '',
    'Client Name': row.invoice.companyName || row.invoice.clientName || '',
    GSTIN: row.invoice.gstin || '',
    'Taxable Value (INR)': row.taxableValue,
    'CGST (INR)': row.cgst,
    'SGST (INR)': row.sgst,
    'IGST (INR)': row.igst,
    'Total Invoice Amount (INR)': row.total
  }));
  const pdfRows = reportRows.map(row => [
    row.invoice.invoiceNo || '-', row.invoice.date || '-', row.invoice.companyName || row.invoice.clientName || '-', row.invoice.gstin || '-',
    `Rs. ${row.taxableValue.toLocaleString('en-IN')}`, `Rs. ${row.cgst.toLocaleString('en-IN')}`, `Rs. ${row.sgst.toLocaleString('en-IN')}`,
    `Rs. ${row.igst.toLocaleString('en-IN')}`, `Rs. ${row.total.toLocaleString('en-IN')}`
  ]);
  const rangeLabel = `${dateRange.from} to ${dateRange.to}`;

  const exportPDF = () => exportBrandedPDF({
    title: 'GST Sales Register / GSTR-1',
    subtitle: `${reportRows.length} GST invoices · Tax summary`,
    dateRangeText: rangeLabel,
    columns,
    rows: pdfRows,
    summaryRows: [[
      'Totals', '', '', '', `Rs. ${totals.taxableValue.toLocaleString('en-IN')}`, `Rs. ${totals.cgst.toLocaleString('en-IN')}`,
      `Rs. ${totals.sgst.toLocaleString('en-IN')}`, `Rs. ${totals.igst.toLocaleString('en-IN')}`, `Rs. ${totals.total.toLocaleString('en-IN')}`
    ]],
    fileName: 'Harix_GST_Sales_Register',
    companyName: settings.companyName,
    companyAddress: settings.address
  });

  const sendToAuditor = () => {
    const subject = encodeURIComponent(`GST Sales Register ${rangeLabel}`);
    const body = encodeURIComponent(`Hello,\n\nPlease find the GST Sales Register / GSTR-1 summary for ${rangeLabel}.\nInvoices: ${reportRows.length}\nTaxable value: INR ${totals.taxableValue.toLocaleString('en-IN')}\nCGST: INR ${totals.cgst.toLocaleString('en-IN')}\nSGST: INR ${totals.sgst.toLocaleString('en-IN')}\nIGST: INR ${totals.igst.toLocaleString('en-IN')}\nTotal: INR ${totals.total.toLocaleString('en-IN')}\n\nPlease attach the downloaded GST Sales Register PDF or Excel export before sending.\n\nRegards,\n${settings.companyName || 'Harix Tech Solutions'}`);
    window.location.href = `mailto:${encodeURIComponent(settings.auditorEmail || '')}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="w-full min-w-0 space-y-4 pb-8">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div><div className="flex items-center gap-2 text-xs font-semibold uppercase text-blue-700"><Receipt className="h-4 w-4" />Tax & Compliance</div><h1 className="mt-1 text-xl font-bold text-slate-900">GST Reports · Sales Register</h1><p className="mt-1 text-xs text-slate-500">GSTR-1 ready invoice register for auditor reconciliation.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => exportToExcel(exportData, 'Harix_GST_Sales_Register')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><FileSpreadsheet className="h-3.5 w-3.5" />Export Excel</button>
          <button type="button" onClick={() => exportToCSV(exportData, 'Harix_GST_Sales_Register')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Download className="h-3.5 w-3.5" />Export CSV</button>
          <button type="button" onClick={exportPDF} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"><FileText className="h-3.5 w-3.5" />Export PDF</button>
          <button type="button" onClick={sendToAuditor} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"><Mail className="h-3.5 w-3.5" />Send to Auditor</button>
        </div>
      </header>

      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <label className="relative min-w-[220px] flex-1"><span className="sr-only">Search GST invoices</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Search invoice, client, GSTIN" className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs outline-none focus:border-blue-500" /></label>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">Date range
          <select value={dateMode} onChange={event => setDateMode(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal">
            <option value="this-month">This Month</option><option value="last-month">Last Month</option><option value="quarter">Financial Quarter</option>
          </select>
        </label>
        {dateMode === 'quarter' && <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">Quarter
          <select value={quarterId} onChange={event => setQuarterId(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal">{quarters.map(quarter => <option key={quarter.id} value={quarter.id}>{quarter.label}</option>)}</select>
        </label>}
        <span className="ml-auto text-xs text-slate-500">{dateRange.from} to {dateRange.to} · {reportRows.length} invoices</span>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[['Taxable Value', totals.taxableValue], ['CGST', totals.cgst], ['SGST', totals.sgst], ['IGST', totals.igst], ['Invoice Total', totals.total]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[10px] font-semibold uppercase text-slate-500">{label}</p><p className="mt-1 font-mono text-sm font-bold text-slate-900">₹{value.toLocaleString('en-IN')}</p></div>)}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-600"><tr>{columns.map(column => <th key={column} className="p-3">{column}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {reportRows.map(({ invoice, taxableValue, cgst, sgst, igst, total }) => <tr key={invoice.id || invoice.invoiceNo} className="text-slate-700 hover:bg-slate-50/70">
                <td className="p-3 font-mono font-bold text-blue-700">{invoice.invoiceNo}</td><td className="p-3">{invoice.date}</td><td className="p-3 font-semibold text-slate-900">{invoice.companyName || invoice.clientName}</td><td className="p-3 font-mono">{invoice.gstin || '-'}</td>
                <td className="p-3 text-right">₹{taxableValue.toLocaleString('en-IN')}</td><td className="p-3 text-right">₹{cgst.toLocaleString('en-IN')}</td><td className="p-3 text-right">₹{sgst.toLocaleString('en-IN')}</td><td className="p-3 text-right">₹{igst.toLocaleString('en-IN')}</td><td className="p-3 text-right font-bold text-slate-900">₹{total.toLocaleString('en-IN')}</td>
              </tr>)}
              {!reportRows.length && <tr><td colSpan="9" className="p-10 text-center text-slate-500">No GST invoices found for this date range.</td></tr>}
            </tbody>
            {reportRows.length > 0 && <tfoot className="border-t border-slate-200 bg-slate-50 font-bold text-slate-900"><tr><td colSpan="4" className="p-3">Totals</td><td className="p-3 text-right">₹{totals.taxableValue.toLocaleString('en-IN')}</td><td className="p-3 text-right">₹{totals.cgst.toLocaleString('en-IN')}</td><td className="p-3 text-right">₹{totals.sgst.toLocaleString('en-IN')}</td><td className="p-3 text-right">₹{totals.igst.toLocaleString('en-IN')}</td><td className="p-3 text-right">₹{totals.total.toLocaleString('en-IN')}</td></tr></tfoot>}
          </table>
        </div>
      </section>
    </div>
  );
};

export default GSTReportsView;
