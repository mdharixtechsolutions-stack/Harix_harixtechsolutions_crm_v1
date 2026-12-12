import React from 'react';
import { useApp } from '../context/AppContext';
import { 
  Home, 
  ChevronRight, 
  LayoutDashboard, 
  Database, 
  Inbox, 
  Users, 
  CheckSquare, 
  AlertCircle, 
  ShieldCheck, 
  UserCheck, 
  BarChart3, 
  Wallet, 
  Settings as SettingsIcon,
  Layers,
  Sparkles
} from 'lucide-react';

export const Breadcrumbs = () => {
  const { activeTab, activeSubTab, navigateTo } = useApp();

  const navigationMeta = {
    dashboard: {
      name: 'Dashboard',
      icon: LayoutDashboard,
      description: 'Executive KPI Overview & Activity Feed',
      subTabs: []
    },
    master: {
      name: 'Master',
      icon: Database,
      description: 'Product Catalog Management',
      subTabs: []
    },
    masters: {
      name: 'Master',
      icon: Database,
      description: 'Product Catalog Management',
      subTabs: []
    },
    crm: {
      name: 'CRM',
      icon: Inbox,
      description: 'Client Contact Info, Interaction History & Lead Pipeline Management',
      subTabs: [
        { key: 'enquiry-view', label: 'Lead Directory' },
        { key: 'enquiry-feed', label: 'Interaction Feed' }
      ]
    },
    enquiry: {
      name: 'CRM',
      icon: Inbox,
      description: 'Client Contact Info, Interaction History & Lead Pipeline Management',
      subTabs: [
        { key: 'enquiry-view', label: 'Lead Directory' },
        { key: 'enquiry-feed', label: 'Interaction Feed' }
      ]
    },
    client: {
      name: 'Client',
      icon: Users,
      description: 'Active Clients, Profiles & Outstanding Dues',
      subTabs: [
        { key: 'client-active', label: 'Active Clients' },
        { key: 'client-outstanding', label: 'Outstanding Dues' }
      ]
    },
    clients: {
      name: 'Client',
      icon: Users,
      description: 'Active Clients, Profiles & Outstanding Dues',
      subTabs: [
        { key: 'client-active', label: 'Active Clients' },
        { key: 'client-outstanding', label: 'Outstanding Dues' }
      ]
    },
    'task-entry': {
      name: 'Task Entry',
      icon: CheckSquare,
      description: 'Technical Tasks, Developer Logs, Assignment & Status Updates',
      subTabs: [
        { key: '', label: 'Sprint Tasks' },
        { key: 'tasks-in-progress', label: 'In Progress' },
        { key: 'tasks-delayed', label: 'Overdue / Delayed' }
      ]
    },
    projects: {
      name: 'Project Management',
      icon: CheckSquare,
      description: 'Active Projects, Current Milestones & Real-time Completion % Tracker',
      subTabs: []
    },
    'project-management': {
      name: 'Project Management',
      icon: CheckSquare,
      description: 'Active Projects, Current Milestones & Real-time Completion % Tracker',
      subTabs: []
    },
    tasks: {
      name: 'Task Entry',
      icon: CheckSquare,
      description: 'Technical Tasks, Developer Logs, Assignment & Status Updates',
      subTabs: [
        { key: '', label: 'Sprint Tasks' },
        { key: 'tasks-in-progress', label: 'In Progress' },
        { key: 'tasks-delayed', label: 'Overdue / Delayed' }
      ]
    },
    pending: {
      name: 'Pending List',
      icon: AlertCircle,
      description: 'Actionable Pending Items, Overdue Tasks, Filters & Exports',
      subTabs: [
        { key: 'pending-actions', label: 'Action Items' },
        { key: 'pending-tasks', label: 'Overdue Tasks' }
      ]
    },
    'pending-list': {
      name: 'Pending List',
      icon: AlertCircle,
      description: 'Actionable Pending Items, Overdue Tasks, Filters & Exports',
      subTabs: [
        { key: 'pending-actions', label: 'Action Items' },
        { key: 'pending-tasks', label: 'Overdue Tasks' }
      ]
    },
    amc: {
      name: 'AMC List',
      icon: ShieldCheck,
      description: 'AMC Contracts, Expiry Tracking, Renewals, Date Filter & Export',
      subTabs: [
        { key: 'amc-active', label: 'Active Contracts' },
        { key: 'amc-expiring', label: 'Expiring Soon' },
        { key: 'amc-logs', label: 'Service Logs' }
      ]
    },
    'amc-list': {
      name: 'AMC List',
      icon: ShieldCheck,
      description: 'AMC Contracts, Expiry Tracking, Renewals, Date Filter & Export',
      subTabs: [
        { key: 'amc-active', label: 'Active Contracts' },
        { key: 'amc-expiring', label: 'Expiring Soon' },
        { key: 'amc-logs', label: 'Service Logs' }
      ]
    },
    hrms: {
      name: 'HRMS',
      icon: UserCheck,
      description: 'Employee Profiles, Attendance, Role-Based Access & Login Controls',
      subTabs: [
        { key: 'hrms-master', label: 'Employee Profiles' },
        { key: 'hrms-attendance', label: 'Attendance' },
        { key: 'hrms-leaves', label: 'Leave Requests' },
        { key: 'hrms-payroll', label: 'Payroll' }
      ]
    },
    reports: {
      name: 'Reports',
      icon: BarChart3,
      description: 'Enquiry, Client, Pending & AMC, Daily Activity Reports with CSV/PDF Export',
      subTabs: [
        { key: 'reports-enquiry', label: 'Enquiry Report' },
        { key: 'reports-client', label: 'Client Report' },
        { key: 'reports-pending', label: 'Pending & AMC' },
        { key: 'reports-daily', label: 'Daily Activity' },
        { key: 'reports-summary', label: 'Executive Summary' },
        { key: 'reports-gst', label: 'GST Sales Register' }
      ]
    },
    accounts: {
      name: 'Accounts',
      icon: Wallet,
      description: 'Double-Entry Ledgers, Vouchers, Day Book, Cash/Bank, Trial Balance, P&L & Balance Sheet',
      subTabs: [
        { key: 'accounts-ledgers', label: 'Ledgers' },
        { key: 'accounts-vouchers', label: 'Vouchers' },
        { key: 'accounts-daybook', label: 'Day Book' },
        { key: 'accounts-cashbank', label: 'Cash & Bank' },
        { key: 'accounts-trialbalance', label: 'Trial Balance' },
        { key: 'accounts-pnl', label: 'Profit & Loss' },
        { key: 'accounts-balancesheet', label: 'Balance Sheet' }
      ]
    },
    settings: {
      name: 'Settings',
      icon: SettingsIcon,
      description: 'Full Desktop Configuration for Company Profile, Branding, GSTIN & Bank Details',
      subTabs: []
    },
    sales: {
      name: 'Sales & Delivery',
      icon: LayoutDashboard,
      description: 'Invoicing & Sales Pipeline',
      subTabs: []
    },
    followups: {
      name: 'Follow Ups',
      icon: LayoutDashboard,
      description: 'Client Communication & Follow Ups',
      subTabs: []
    }
  };

  const currentMeta = navigationMeta[activeTab] || navigationMeta.dashboard;
  const CurrentIcon = currentMeta.icon || LayoutDashboard;

  // Determine subtab label
  const activeSubTabObj = currentMeta.subTabs.find(s => s.key === activeSubTab);
  const subTabLabel = activeSubTabObj ? activeSubTabObj.label : (activeSubTab ? activeSubTab.replace(/^[a-z]+-/, '') : '');

  return (
    <div className="mb-3 bg-white/90 backdrop-blur-xs border border-slate-200/90 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 shadow-2xs">
      {/* Clean Breadcrumb Trail */}
      <div className="flex items-center space-x-2 text-xs flex-wrap">
        <button
          onClick={() => navigateTo('dashboard')}
          className="text-slate-400 hover:text-blue-600 transition flex items-center space-x-1"
          title="Dashboard"
        >
          <Home className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Home</span>
        </button>

        <ChevronRight className="w-3 h-3 text-slate-300" />

        <div className="flex items-center space-x-1.5 font-bold text-slate-800">
          <CurrentIcon className="w-3.5 h-3.5 text-blue-600" />
          <span>{currentMeta.name}</span>
        </div>

        {subTabLabel && (
          <>
            <ChevronRight className="w-3 h-3 text-slate-300" />
            <span className="font-semibold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-lg text-[11px] capitalize border border-blue-200/50">
              {subTabLabel}
            </span>
          </>
        )}
      </div>

      <div className="text-[11px] text-slate-400 hidden md:flex items-center space-x-1.5">
        <span>Harix Tech Solutions ERP</span>
      </div>
    </div>
  );
};
