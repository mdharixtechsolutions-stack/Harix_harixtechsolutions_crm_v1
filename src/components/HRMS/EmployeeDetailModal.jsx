import React from 'react';
import { useApp } from '../../context/AppContext';
import { 
  X, 
  User, 
  Phone, 
  Mail, 
  Calendar, 
  Clock, 
  DollarSign, 
  Shield, 
  FileText, 
  Download, 
  Building2, 
  CheckCircle,
  Briefcase,
  Lock,
  Printer
} from 'lucide-react';
import { 
  generateOfferLetterPDF, 
  generateAppointmentLetterPDF, 
  generateExperienceCertificatePDF 
} from '../../utils/pdfGenerator';
import { calculateEmployeePayroll } from '../../utils/salaryCalculator';

export const EmployeeDetailModal = ({ isOpen, onClose, employee }) => {
  const { settings = {}, attendance = [], leaves = [], leaveRequests = [] } = useApp();

  if (!isOpen || !employee) return null;

  const payrollMetrics = calculateEmployeePayroll(
    employee, 
    attendance, 
    leaves.length > 0 ? leaves : leaveRequests
  ) || {};

  const basicSalary = Number(employee.basicSalary || employee.salary) || 45000;
  const hra = Number(employee.hra) || Math.round(basicSalary * 0.4);
  const allowances = Number(employee.allowances) || Math.round(basicSalary * 0.35);
  const deductions = Number(employee.deductions) || Math.round(basicSalary * 0.05); // 5% PF
  const grossMonthly = basicSalary + hra + allowances;
  const netMonthly = payrollMetrics.netSalary || (grossMonthly - deductions);
  const annualCtc = grossMonthly * 12;

  const loginFrom = employee.shiftStart || employee.loginFromTime || '09:00 AM';
  const loginTo = employee.shiftEnd || employee.loginToTime || '07:00 PM';
  const empId = employee.empCode || employee.employeeId || employee.id || 'HTS-001';

  const permissions = [
    { name: 'CRM & Lead Entry', granted: true },
    { name: 'Customer / Client Directory', granted: true },
    { name: 'Task & Sprint Management', granted: true },
    { name: 'AMC Contract Management', granted: employee.role !== 'Developer' },
    { name: 'Accounts & Vouchers', granted: employee.role === 'Admin' || employee.role === 'HR' || employee.role === 'Account' },
    { name: 'HRMS & Staff Directory', granted: employee.role === 'Admin' || employee.role === 'HR' },
    { name: 'Executive Reports', granted: employee.role === 'Admin' || employee.role === 'Super Admin' }
  ];

  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-900 via-indigo-950 to-slate-950 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img
              src={employee.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
              alt={employee.name}
              className="w-12 h-12 rounded-full object-cover border-2 border-purple-400/50 shadow-sm"
            />
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-xs font-bold text-purple-300 bg-purple-900/60 px-2 py-0.5 rounded-lg border border-purple-400/30">
                  {empId}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  employee.status === 'Active' ? 'bg-emerald-500 text-white' : 'bg-slate-400 text-white'
                }`}>
                  {employee.status || 'Active'}
                </span>
              </div>
              <h3 className="font-bold text-base mt-0.5">{employee.name}</h3>
              <p className="text-[11px] text-purple-200">
                {employee.designation || 'Staff'} • {employee.department || 'Operations'}
              </p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="text-white/70 hover:text-white p-1.5 hover:bg-white/10 rounded-xl transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-slate-700 bg-slate-50/50">
          {/* Section 1: Demographics & Personal Details */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h4 className="font-bold text-xs text-purple-900 uppercase tracking-wider flex items-center space-x-1.5">
              <User className="w-3.5 h-3.5 text-purple-600" />
              <span>Personal & Contact Information</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Mobile Phone</span>
                <span className="font-bold text-slate-900">{employee.phone || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Official Email</span>
                <span className="font-mono text-slate-700 truncate block">{employee.email || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Date of Joining</span>
                <span className="font-mono font-bold text-slate-900">{employee.joinDate || employee.dateOfJoining || '2025-01-01'}</span>
              </div>
            </div>
          </div>

          {/* Section 2: Active Login Time Window & Biometrics */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h4 className="font-bold text-xs text-purple-900 uppercase tracking-wider flex items-center space-x-1.5">
              <Clock className="w-3.5 h-3.5 text-purple-600" />
              <span>Active Login Time Window & Shift Access</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-purple-50/60 p-3 rounded-xl border border-purple-100">
              <div>
                <span className="text-purple-700 text-[10px] font-bold uppercase block">Allowed Shift Timing</span>
                <strong className="text-purple-950 font-mono text-xs">{loginFrom} - {loginTo}</strong>
              </div>
              <div>
                <span className="text-purple-700 text-[10px] font-bold uppercase block">Biometric / Web Check-In</span>
                <span className="text-emerald-700 font-bold font-mono">09:15 AM (On-Time)</span>
              </div>
              <div>
                <span className="text-purple-700 text-[10px] font-bold uppercase block">Daily Working Hours</span>
                <span className="font-mono font-bold text-slate-800">8.5 Hours Standard</span>
              </div>
            </div>
          </div>

          {/* Section 2.5: Automated Salary Calculation & Attendance Summary */}
          <div className="bg-gradient-to-br from-indigo-50/80 to-blue-50/80 p-4 rounded-2xl border border-indigo-200/80 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-200/60 pb-2.5">
              <div>
                <h4 className="font-bold text-xs text-indigo-950 uppercase tracking-wider flex items-center space-x-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-indigo-700" />
                  <span>Live Automated Salary Accrual & Attendance Summary</span>
                </h4>
                <p className="text-[10px] text-indigo-600 font-medium">Computed in real-time from biometric check-ins & approved leaves</p>
              </div>
              <span className="text-[11px] font-mono font-extrabold text-blue-900 bg-white px-2.5 py-1 rounded-xl border border-indigo-200 shadow-2xs self-start sm:self-auto">
                Live Accrued: ₹{(payrollMetrics.liveAccruedSalary || 0).toLocaleString('en-IN')}
              </span>
            </div>

            {/* Formula Breakdown Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="bg-white p-2.5 rounded-xl border border-indigo-100 shadow-2xs">
                <span className="text-[9px] uppercase font-bold text-slate-400 block">Total Days / Month</span>
                <span className="font-mono text-xs font-bold text-slate-900">{payrollMetrics.daysInMonth || 30} Days</span>
                <span className="text-[9px] text-slate-500 block">Current Cycle</span>
              </div>

              <div className="bg-white p-2.5 rounded-xl border border-indigo-100 shadow-2xs">
                <span className="text-[9px] uppercase font-bold text-slate-400 block">Payable Days</span>
                <span className="font-mono text-xs font-bold text-blue-700">{payrollMetrics.payableDays || 0} Days</span>
                <span className="text-[9px] text-indigo-600 block font-medium">Total - Unapp - Half</span>
              </div>

              <div className="bg-white p-2.5 rounded-xl border border-indigo-100 shadow-2xs">
                <span className="text-[9px] uppercase font-bold text-slate-400 block">Daily Rate</span>
                <span className="font-mono text-xs font-bold text-purple-700">₹{payrollMetrics.dailyRate || 0}</span>
                <span className="text-[9px] text-purple-600 block font-medium">Basic / Total Days</span>
              </div>

              <div className="bg-emerald-500 text-white p-2.5 rounded-xl shadow-xs">
                <span className="text-[9px] uppercase font-bold text-emerald-100 block">Net Projected Pay</span>
                <span className="font-mono text-xs font-extrabold text-white">₹{(payrollMetrics.netSalary || 0).toLocaleString('en-IN')}</span>
                <span className="text-[9px] text-emerald-100 block font-medium">(Rate x Days) + Inc - Ded</span>
              </div>
            </div>

            {/* Attendance & Session Metrics */}
            <div className="bg-white p-3 rounded-xl border border-indigo-100 grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-[10px]">
              <div>
                <span className="text-slate-400 block">Present Days</span>
                <strong className="text-emerald-700 font-mono text-xs">{payrollMetrics.presentDays || 0}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Half Days</span>
                <strong className="text-amber-700 font-mono text-xs">{payrollMetrics.halfDays || 0}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Unapproved Lvs</span>
                <strong className="text-rose-700 font-mono text-xs">{payrollMetrics.unapprovedLeaves || 0}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Total Hours</span>
                <strong className="text-blue-900 font-mono text-xs">{payrollMetrics.totalHoursWorked || 0}h</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Overtime</span>
                <strong className="text-indigo-700 font-mono text-xs">{payrollMetrics.overtimeHours || 0}h</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Late Marks</span>
                <strong className="text-orange-600 font-mono text-xs">{payrollMetrics.lateMarks || 0}</strong>
              </div>
            </div>
          </div>

          {/* Section 3: Salary CTC Breakdown */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs text-purple-900 uppercase tracking-wider flex items-center space-x-1.5">
                <DollarSign className="w-3.5 h-3.5 text-purple-600" />
                <span>Compensation Structure & Annual CTC</span>
              </h4>
              <span className="text-xs font-mono font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                Annual CTC: ₹{annualCtc.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-semibold">Basic Salary</span>
                <strong className="font-mono text-xs text-slate-900">₹{basicSalary.toLocaleString('en-IN')}</strong>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-semibold">HRA Allowance</span>
                <strong className="font-mono text-xs text-slate-900">₹{hra.toLocaleString('en-IN')}</strong>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-semibold">PF & Tax Ded</span>
                <strong className="font-mono text-xs text-rose-600">₹{deductions.toLocaleString('en-IN')}</strong>
              </div>
              <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
                <span className="text-[10px] text-emerald-800 block font-bold">Net Monthly Pay</span>
                <strong className="font-mono text-xs text-emerald-700 font-extrabold">₹{netMonthly.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>

          {/* Section 4: Role Permissions */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h4 className="font-bold text-xs text-purple-900 uppercase tracking-wider flex items-center space-x-1.5">
              <Shield className="w-3.5 h-3.5 text-purple-600" />
              <span>Assigned RBAC Screen Access Permissions</span>
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {permissions.map((perm, idx) => (
                <div key={idx} className="flex items-center space-x-2 p-2 bg-slate-50 rounded-xl border border-slate-100">
                  <CheckCircle className={`w-3.5 h-3.5 ${perm.granted ? 'text-emerald-600' : 'text-slate-300'}`} />
                  <span className={`text-[11px] ${perm.granted ? 'font-semibold text-slate-800' : 'text-slate-400'}`}>
                    {perm.name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Section 5: Official Staff Documents & Letters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h4 className="font-bold text-xs text-purple-900 uppercase tracking-wider flex items-center space-x-1.5">
              <FileText className="w-3.5 h-3.5 text-purple-600" />
              <span>Official HR Documents & Certificates</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={() => generateOfferLetterPDF(employee, settings)}
                className="flex items-center justify-between p-3 rounded-xl border border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100/80 transition text-indigo-900 group"
              >
                <div>
                  <strong className="block text-xs">Offer Letter</strong>
                  <span className="text-[10px] text-indigo-600">PDF with CTC breakup</span>
                </div>
                <Download className="w-4 h-4 text-indigo-600 group-hover:scale-110 transition" />
              </button>

              <button
                onClick={() => generateAppointmentLetterPDF(employee, settings)}
                className="flex items-center justify-between p-3 rounded-xl border border-purple-200 bg-purple-50/60 hover:bg-purple-100/80 transition text-purple-900 group"
              >
                <div>
                  <strong className="block text-xs">Appointment Letter</strong>
                  <span className="text-[10px] text-purple-600">Service terms & seal</span>
                </div>
                <Download className="w-4 h-4 text-purple-600 group-hover:scale-110 transition" />
              </button>

              <button
                onClick={() => generateExperienceCertificatePDF(employee, settings)}
                className="flex items-center justify-between p-3 rounded-xl border border-teal-200 bg-teal-50/60 hover:bg-teal-100/80 transition text-teal-900 group"
              >
                <div>
                  <strong className="block text-xs">Experience Cert</strong>
                  <span className="text-[10px] text-teal-600">Tenure verification</span>
                </div>
                <Download className="w-4 h-4 text-teal-600 group-hover:scale-110 transition" />
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500 font-mono">
            Employee Record: {empId}
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 font-semibold text-slate-700 bg-white hover:bg-slate-200 rounded-xl border border-slate-200 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
