import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  ShieldCheck, 
  Clock, 
  Wrench, 
  PlusCircle, 
  Search, 
  AlertTriangle, 
  CheckCircle, 
  CreditCard, 
  Building2, 
  Calendar, 
  X, 
  FileText,
  Download
} from 'lucide-react';
import { ReceiptModal } from '../Search/ReceiptModal';
import { exportToExcel, exportToCSV, exportBrandedPDF } from '../../utils/exportUtils';
import { filterByDateRange } from '../../utils/exportUtils';
import { DateRangeFilterBar } from '../Common/DateRangeFilterBar';

export const AMCView = () => {
  const { 
    activeSubTab, 
    amcContracts = [], 
    renewAMCContract, 
    addAMCServiceLog, 
    collectAMCContractPayment,
    customers = [],
    settings = {},
    showToast,
    currentUser
  } = useApp();

  const safeContracts = Array.isArray(amcContracts) ? amcContracts : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];

  const [searchTerm, setSearchTerm] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePreset, setDatePreset] = useState('all');
  const [selectedCustomerForReceipt, setSelectedCustomerForReceipt] = useState(null);
  
  // Service Log Modal State
  const [selectedAMCForLog, setSelectedAMCForLog] = useState(null);
  const [logNotes, setLogNotes] = useState('');
  const [technicianName, setTechnicianName] = useState('');

  const currentView = activeSubTab || 'amc-active';

  const handleRenew = async (contract) => {
    if (confirm(`Renew AMC Contract for "${contract.companyName}" (${contract.productName}) for an additional year?`)) {
      const renewed = await renewAMCContract(contract.id);
      if (renewed) showToast({ title: 'AMC renewed', message: `${contract.contractNo} is renewed through ${renewed.endDate}.`, type: 'success' });
    }
  };

  const handleSaveLog = async (e) => {
    e.preventDefault();
    if (!logNotes.trim()) {
      alert('Please enter service notes.');
      return;
    }

    if (addAMCServiceLog && selectedAMCForLog) {
      const savedLog = await addAMCServiceLog(selectedAMCForLog.id || selectedAMCForLog.contractNo, {
        date: new Date().toISOString().split('T')[0],
        technician: technicianName || currentUser?.name || '',
        serviceType: 'Preventive Health Check & Security Patch',
        notes: logNotes,
        status: 'Completed'
      });
      if (!savedLog) return;
    }

    showToast({ title: 'Service visit saved', message: `Service log recorded for ${selectedAMCForLog.companyName}.`, type: 'success' });
    setSelectedAMCForLog(null);
    setLogNotes('');
  };

  const handlePaymentCollect = (contract) => {
    const cust = safeCustomers.find(c => c.companyName === contract.companyName || c.customerId === contract.customerId);
    if (cust) {
      setSelectedCustomerForReceipt({ ...cust, amcDueAmount: Number(contract.dueAmount) || 0, amcContractId: contract.id });
    } else {
      showToast({ title: 'Client profile unavailable', message: 'This AMC contract is not linked to a saved client profile. Refresh clients and try again.', type: 'error' });
    }
  };

  const filteredContracts = useMemo(() => {
    const dateFiltered = filterByDateRange(safeContracts, contract => contract.endDate || contract.startDate, fromDate, toDate);
    return dateFiltered.filter(c => {
      const matchesSearch = 
        (c.contractNo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.companyName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.productName || '').toLowerCase().includes(searchTerm.toLowerCase());

      if (currentView === 'amc-expiring') {
        return matchesSearch && (c.status === 'Expiring Soon' || c.status === 'Expired');
      }
      return matchesSearch;
    });
  }, [safeContracts, searchTerm, fromDate, toDate, currentView]);

  const filteredServiceLogs = useMemo(() => {
    const logs = safeContracts.flatMap(contract =>
      (Array.isArray(contract.serviceLogs) ? contract.serviceLogs : []).map(log => ({
        ...log,
        contractNo: contract.contractNo || '',
        companyName: contract.companyName || '',
        productName: contract.productName || ''
      }))
    );
    return filterByDateRange(logs, log => log.date || log.serviceDate, fromDate, toDate).filter(log => {
      const query = searchTerm.trim().toLowerCase();
      return !query || [log.contractNo, log.companyName, log.productName, log.technician, log.serviceType, log.notes]
        .some(value => String(value || '').toLowerCase().includes(query));
    });
  }, [safeContracts, searchTerm, fromDate, toDate]);

  const isServiceLogsView = currentView === 'amc-logs';

  const handleExportCSV = () => {
    if (isServiceLogsView) {
      exportToCSV(filteredServiceLogs.map(log => ({
        'Service Date': log.date || log.serviceDate || '-',
        'Contract No': log.contractNo || '-',
        'Company Name': log.companyName || '-',
        'Product': log.productName || '-',
        'Technician': log.technician || '-',
        'Service Type': log.serviceType || '-',
        'Work Performed': log.notes || '',
        'Status': log.status || 'Completed'
      })), 'Harix_AMC_Service_Logs');
      return;
    }
    const data = filteredContracts.map(c => ({
      'Contract No': c.contractNo || '-',
      'Company Name': c.companyName || '-',
      'Product / System': c.productName || '-',
      'Start Date': c.startDate || '-',
      'End Date': c.endDate || '-',
      'Annual Fee (INR)': c.amcAmount || 0,
      'Due Amount (INR)': c.dueAmount || 0,
      'Visits Completed': `${c.completedVisitsCount || 0}/${c.serviceVisitsCount || 4}`,
      'Status': c.status || 'Active'
    }));
    exportToCSV(data, 'Harix_AMC_Contracts_Report');
  };

  const handleExportPDF = () => {
    if (isServiceLogsView) {
      exportBrandedPDF({
        title: 'AMC Service Logs',
        subtitle: `Preventive visits and support work (${filteredServiceLogs.length} records)`,
        dateRangeText: fromDate && toDate ? `${fromDate} to ${toDate}` : fromDate ? `From ${fromDate}` : toDate ? `Up to ${toDate}` : 'All Time',
        columns: ['Date', 'Contract No', 'Client', 'Product', 'Technician', 'Service Type', 'Work Performed', 'Status'],
        rows: filteredServiceLogs.map(log => [log.date || log.serviceDate || '-', log.contractNo, log.companyName, log.productName, log.technician, log.serviceType, log.notes, log.status || 'Completed']),
        fileName: 'Harix_AMC_Service_Logs',
        companyName: settings?.companyName,
        companyAddress: settings?.address
      });
      return;
    }
    const columns = ['Contract No', 'Company Name', 'Software Solution', 'Start Date', 'Expiry Date', 'Annual AMC (INR)', 'Due (INR)', 'Status'];
    const rows = filteredContracts.map(c => [
      c.contractNo || '-',
      c.companyName || '-',
      c.productName || '-',
      c.startDate || '-',
      c.endDate || '-',
      `Rs. ${(c.amcAmount || 0).toLocaleString('en-IN')}`,
      `Rs. ${(c.dueAmount || 0).toLocaleString('en-IN')}`,
      c.status || 'Active'
    ]);

    const totalVal = filteredContracts.reduce((s, c) => s + (c.amcAmount || 0), 0);
    const totalDue = filteredContracts.reduce((s, c) => s + (c.dueAmount || 0), 0);
    const dateRangeStr = fromDate && toDate ? `${fromDate} to ${toDate}` : fromDate ? `From ${fromDate}` : toDate ? `Up to ${toDate}` : 'All Time';

    exportBrandedPDF({
      title: 'AMC Support & Service Contracts Master Report',
      subtitle: `Annual Maintenance Contracts, SLA Upgrades & Expiry Tracking (${filteredContracts.length} Contracts)`,
      dateRangeText: dateRangeStr,
      columns,
      rows,
      summaryRows: [
        ['Total Contracts:', `${filteredContracts.length} Contracts`, '', '', 'Totals:', `Rs. ${totalVal.toLocaleString('en-IN')}`, `Rs. ${totalDue.toLocaleString('en-IN')}`, '']
      ],
      fileName: 'Harix_AMC_Contracts_Report',
      companyName: settings?.companyName,
      companyAddress: settings?.address
    });
  };

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* Uniform Date Range Filter & Export Bar */}
      <DateRangeFilterBar 
        fromDate={fromDate}
        toDate={toDate}
        preset={datePreset}
        onPresetChange={setDatePreset}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onReset={() => {
          setFromDate('');
          setToDate('');
          setDatePreset('all');
        }}
        onExportCSV={handleExportCSV}
        onExportPDF={handleExportPDF}
        recordCount={isServiceLogsView ? filteredServiceLogs.length : filteredContracts.length}
        label={isServiceLogsView ? 'Service Date' : 'AMC Expiry Window'}
      />

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-1 items-center space-x-2 w-full md:w-auto">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isServiceLogsView ? 'Search service log by contract, client, technician or notes...' : 'Search AMC by contract #, company or product...'}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Contracts Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {isServiceLogsView ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="p-3.5">Service Date</th>
                <th className="p-3.5">Contract No</th>
                <th className="p-3.5">Client & Product</th>
                <th className="p-3.5">Technician</th>
                <th className="p-3.5">Service Type</th>
                <th className="p-3.5">Work Performed / Notes</th>
                <th className="p-3.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredServiceLogs.length ? filteredServiceLogs.map(log => (
                <tr key={log.id} className="align-top hover:bg-slate-50/80">
                  <td className="whitespace-nowrap p-3.5 font-mono text-slate-600">{log.date || log.serviceDate || '-'}</td>
                  <td className="whitespace-nowrap p-3.5 font-mono font-semibold text-[#0a2552]">{log.contractNo}</td>
                  <td className="p-3.5"><div className="font-semibold text-slate-900">{log.companyName}</div><div className="text-[11px] text-slate-500">{log.productName}</div></td>
                  <td className="p-3.5">{log.technician || '-'}</td>
                  <td className="p-3.5">{log.serviceType || 'Preventive Service'}</td>
                  <td className="max-w-sm whitespace-pre-wrap break-words p-3.5 text-slate-600">{log.notes || '-'}</td>
                  <td className="p-3.5 text-center"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">{log.status || 'Completed'}</span></td>
                </tr>
              )) : (
                <tr><td colSpan={7} className="p-10 text-center text-slate-500">No service logs found. Open AMC Contracts and select the wrench icon to record a service visit.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="p-3.5">Contract No</th>
                <th className="p-3.5">Client & Company</th>
                <th className="p-3.5">Software Solution</th>
                <th className="p-3.5">Duration Period</th>
                <th className="p-3.5 text-right">Annual AMC Fee</th>
                <th className="p-3.5 text-right">Pending Dues</th>
                <th className="p-3.5 text-center">Service Visits</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredContracts.length > 0 ? (
                filteredContracts.map(contract => (
                  <tr key={contract.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3.5 font-mono font-bold text-amber-700">{contract.contractNo}</td>
                    <td className="p-3.5">
                      <div className="font-bold text-slate-900">{contract.companyName}</div>
                      <div className="text-[11px] text-slate-500">{contract.contactPerson} ({contract.phone})</div>
                    </td>
                    <td className="p-3.5 font-semibold text-slate-800">{contract.productName}</td>
                    <td className="p-3.5 font-mono text-[11px] text-slate-600">
                      <div>{contract.startDate} to</div>
                      <div className="font-bold text-slate-900">{contract.endDate}</div>
                    </td>
                    <td className="p-3.5 text-right font-bold text-slate-900 font-mono">
                      ₹{(contract.amcAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3.5 text-right font-mono">
                      {(contract.dueAmount || 0) > 0 ? (
                        <span className="font-bold text-rose-600">₹{contract.dueAmount.toLocaleString('en-IN')}</span>
                      ) : (
                        <span className="text-emerald-600 font-bold">Cleared (₹0)</span>
                      )}
                    </td>
                    <td className="p-3.5 text-center">
                      <span className="font-bold bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                        {contract.completedVisitsCount || 0} / {contract.serviceVisitsCount || 4}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        contract.status === 'Active' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                        contract.status === 'Expiring Soon' ? 'bg-amber-100 text-amber-800 border border-amber-300' :
                        'bg-rose-100 text-rose-800 border border-rose-300'
                      }`}>
                        {contract.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => setSelectedAMCForLog(contract)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="Log Preventive Service Visit"
                        >
                          <Wrench className="w-4 h-4" />
                        </button>
                        {(contract.dueAmount || 0) > 0 && (
                          <button
                            onClick={() => handlePaymentCollect(contract)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
                            title="Collect AMC Payment"
                          >
                            <CreditCard className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleRenew(contract)}
                          className="inline-flex items-center space-x-1 bg-amber-500 hover:bg-amber-600 text-white font-bold px-2 py-1 rounded-lg text-[10px] transition"
                          title="Renew Contract"
                        >
                          <Clock className="w-3 h-3" />
                          <span>Renew</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    No AMC contracts found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Service Visit Log Modal */}
      {selectedAMCForLog && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Wrench className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-base text-slate-900">Log Preventive Service Visit</h3>
              </div>
              <button onClick={() => setSelectedAMCForLog(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveLog} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Contract / Client</label>
                <div className="p-2.5 bg-slate-50 rounded-xl border font-bold text-slate-800">
                  {selectedAMCForLog.companyName} ({selectedAMCForLog.contractNo})
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Assigned Support Technician</label>
                <input
                  type="text"
                  value={technicianName || currentUser?.name || ''}
                  onChange={(e) => setTechnicianName(e.target.value)}
                  className="w-full p-2.5 border rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Service Work Performed & Client Status</label>
                <textarea
                  rows={3}
                  value={logNotes}
                  onChange={(e) => setLogNotes(e.target.value)}
                  placeholder="Database backup verified, security update applied, client confirmed normal operations..."
                  className="w-full p-2.5 border rounded-xl"
                  required
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedAMCForLog(null)}
                  className="px-4 py-2 bg-slate-100 rounded-xl text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl"
                >
                  Save Service Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Receipt Modal */}
      <ReceiptModal
        isOpen={!!selectedCustomerForReceipt}
        onClose={() => setSelectedCustomerForReceipt(null)}
        customer={selectedCustomerForReceipt}
        onCollectAMC={selectedCustomerForReceipt?.amcContractId
          ? amount => collectAMCContractPayment(selectedCustomerForReceipt.amcContractId, amount)
          : undefined}
      />
    </div>
  );
};

export default AMCView;
