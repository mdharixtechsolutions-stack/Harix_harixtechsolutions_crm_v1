import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { canAccessScreen } from '../utils/accessControl';
import { 
  LayoutDashboard, 
  Database,
  Inbox, 
  Users, 
  CheckSquare, 
  CreditCard,
  AlertCircle, 
  ShieldCheck, 
  UserCheck, 
  BarChart3, 
  Wallet, 
  Settings,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  PlusCircle,
  FileText,
  Clock,
  List,
  Layers,
  BookOpen,
  PieChart,
  UserPlus,
  CheckCircle,
  Wrench,
  DollarSign,
  Tag,
  Calendar,
  Banknote,
  Scale,
  TrendingUp,
  LayoutGrid,
  FolderGit2,
  Search,
  Building2,
  Landmark,
  MessageCircle,
  RefreshCw,
  X
} from 'lucide-react';

export const Sidebar = ({ 
  isMobileOpen, 
  isDesktopOpen = true,
  onToggleDesktop,
  onCloseMobile
}) => {
  const { 
    currentUser,
    activeTab, 
    activeSubTab, 
    navigateTo, 
    enquiries = [], 
    customers = [],
    amcContracts = [], 
    followUps = [], 
    tasks = [], 
    invoices = [] 
  } = useApp();

  const safeEnquiries = Array.isArray(enquiries) ? enquiries : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];
  const safeAmcContracts = Array.isArray(amcContracts) ? amcContracts : [];
  const safeFollowUps = Array.isArray(followUps) ? followUps : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];

  // Manage open state for collapsible dropdown menus - start collapsed
  const [openMenus, setOpenMenus] = useState({
    crm: false,
    client: false,
    tasks: false,
    pending: false,
    amc: false,
    hrms: false,
    reports: false,
    accounts: false,
    settings: false
  });

  const toggleMenu = (menuKey) => {
    setOpenMenus(prev => ({ ...prev, [menuKey]: !prev[menuKey] }));
  };

  const canAccess = (moduleKey) => canAccessScreen(currentUser, moduleKey);

  const newEnquiriesCount = safeEnquiries.filter(e => e.status === 'New').length;
  const expiringAMCCount = safeAmcContracts.filter(a => a.status === 'Expiring Soon' || a.status === 'Expired').length;
  const pendingActionsCount = 
    safeFollowUps.filter(f => f.status === 'Pending').length + 
    safeInvoices.filter(i => (i.dueAmount || 0) > 0);
  const overdueTasksCount = safeTasks.filter(t => t.status === 'Delayed' || (t.status !== 'Completed' && new Date(t.deadline) < new Date())).length;
  const activeClientsCount = safeCustomers.filter(c => c.status === 'Active').length;

  const handleNav = (tab, subTab = '') => {
    navigateTo(tab, subTab);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Backdrop for mobile */}
      <div
        className={`fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-[2px] transition-opacity duration-300 ease-out lg:hidden ${isMobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <aside className={`
        fixed top-0 bottom-0 left-0 z-50 h-screen
        w-[min(20rem,calc(100vw-2.5rem))] bg-[#0a2552] text-slate-100 flex-shrink-0 min-h-0 overscroll-contain
        border-r border-white/10 flex flex-col justify-between select-none overflow-hidden
        transition-[transform,width,opacity] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform shadow-xl
        lg:sticky lg:top-0 lg:bottom-auto lg:h-full
        ${isDesktopOpen ? 'lg:w-64 lg:opacity-100 lg:overflow-visible' : 'lg:w-0 lg:opacity-0 lg:border-r-0 lg:overflow-hidden'}
        ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {isDesktopOpen && (
          <button
            type="button"
            onClick={onToggleDesktop}
            aria-label="Collapse sidebar"
            aria-expanded="true"
            className="hidden lg:flex absolute right-1 top-2 z-[60] h-6 w-6 items-center justify-center rounded-md border border-white/20 bg-transparent text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f39a0d]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}
        <div className="flex-1 flex flex-col min-h-0 lg:w-64 lg:min-w-[16rem]">
          <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-300">Navigation</span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-2 rounded-lg text-white hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1768bc]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {/* Unified sequential menu */}
          <nav id="main-navigation-sidebar" aria-label="Main navigation" className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 space-y-1 scrollbar-thin scrollbar-thumb-slate-200">
          
          {/* 1. Dashboard */}
          {canAccess('dashboard') && (
            <button
              onClick={() => handleNav('dashboard')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                activeTab === 'dashboard'
                  ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                  : 'text-white hover:bg-white/10 hover:text-white'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <LayoutDashboard className={`w-4 h-4 ${activeTab === 'dashboard' ? 'text-[#0a2552]' : 'text-white'}`} />
                <span>Dashboard</span>
              </div>
              {activeTab === 'dashboard' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#1768bc]" />
              )}
            </button>
          )}

          {/* 2. Master Catalog */}
          {canAccess('master') && (
            <div className="pt-0.5">
              <button
                onClick={() => handleNav('master')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  (activeTab === 'master' || activeTab === 'masters')
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Database className="w-4 h-4 text-inherit" />
                  <span>Master Catalog</span>
                </div>
              </button>
            </div>
          )}

          {/* ========================================================================= */}
          {/* RELOCATED SEARCH NAVIGATION: Directly Positioned Below Master Menu Item */}
          {/* ========================================================================= */}
          {(canAccess('search-enquiry') || canAccess('search-customer')) && (
            <div className="pt-1.5 pb-1 space-y-1 border-t border-b border-white/10 my-1.5">
              <div className="px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between">
                <span>Quick Lookups</span>
                <Search className="w-3 h-3 text-inherit" />
              </div>

              {/* Search Enquiry */}
              {canAccess('search-enquiry') && (
                <button
                  onClick={() => handleNav('search-enquiry')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    (activeTab === 'search-enquiry' || activeTab === 'search-enquiries')
                      ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                      : 'text-white hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Inbox className={`w-4 h-4 ${(activeTab === 'search-enquiry' || activeTab === 'search-enquiries') ? 'text-[#0a2552] font-bold' : 'text-white'}`} />
                    <span>Search Enquiry</span>
                  </div>
                </button>
              )}

              {/* Search Customer */}
              {canAccess('search-customer') && (
                <button
                  onClick={() => handleNav('search-customer')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    (activeTab === 'search-customer' || activeTab === 'search-customers' || activeTab === 'search-customer-360')
                      ? 'bg-emerald-50 text-emerald-700 font-bold border-l-2 border-emerald-600 shadow-xs'
                      : 'text-white hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Users className={`w-4 h-4 ${(activeTab === 'search-customer' || activeTab === 'search-customers' || activeTab === 'search-customer-360') ? 'text-[#0a2552] font-bold' : 'text-white'}`} />
                    <span>Search Customer</span>
                  </div>
                  
                </button>
              )}
            </div>
          )}

          {/* 3. CRM (Enquiry Entry, Lead Management & Pipeline) */}
          {canAccess('crm') && (
            <div className="pt-0.5">
              <button
                onClick={() => toggleMenu('crm')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  (activeTab === 'crm' || activeTab === 'enquiry')
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Inbox className="w-4 h-4 text-inherit" />
                  <span>CRM</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  {newEnquiriesCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#edf5fb] text-[#1768bc]">
                      {newEnquiriesCount}
                    </span>
                  )}
                  {openMenus.crm ? <ChevronDown className="w-3.5 h-3.5 text-inherit" /> : <ChevronRight className="w-3.5 h-3.5 text-inherit" />}
                </div>
              </button>

              {openMenus.crm && (
                <div className="ml-3 pl-3 border-l border-white/15 mt-1 space-y-0.5">
                  {canAccess('crm-enquiries') && <button
                    onClick={() => handleNav('crm', 'enquiry-view')}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'crm' || activeTab === 'enquiry') && (activeSubTab === 'enquiry-view' || !activeSubTab)
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <List className="w-3.5 h-3.5 text-inherit" />
                      <span>Lead Directory</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-300">{safeEnquiries.length}</span>
                  </button>}

                  {canAccess('crm-interactions') && <button
                    onClick={() => handleNav('crm', 'enquiry-feed')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'crm' || activeTab === 'enquiry') && activeSubTab === 'enquiry-feed'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 text-inherit" />
                    <span>Interaction Feed</span>
                  </button>}

                </div>
              )}
            </div>
          )}

          {/* 4. Client (Active clients, profiles, and outstanding dues) */}
          {canAccess('client') && (
            <div className="pt-0.5">
              <button
                onClick={() => toggleMenu('client')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  (activeTab === 'client' || activeTab === 'clients')
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Users className="w-4 h-4 text-inherit" />
                  <span>Client</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  {openMenus.client ? <ChevronDown className="w-3.5 h-3.5 text-inherit" /> : <ChevronRight className="w-3.5 h-3.5 text-inherit" />}
                </div>
              </button>

              {openMenus.client && (
                <div className="ml-3 pl-3 border-l border-white/15 mt-1 space-y-0.5">
                  {canAccess('client-active') && <button
                    onClick={() => handleNav('client', 'client-active')}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'client' || activeTab === 'clients') && activeSubTab === 'client-active'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <CheckCircle className="w-3.5 h-3.5 text-inherit" />
                      <span>Active Clients</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-teal-700">{activeClientsCount}</span>
                  </button>}

                </div>
              )}
            </div>
          )}

          {/* 5. Task Entry (Technical tasks, developer logs, assignment, and status updates) */}
          {canAccess('tasks') && (
            <div className="pt-0.5">
              <button
                onClick={() => toggleMenu('tasks')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  (activeTab === 'task-entry' || activeTab === 'tasks')
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <CheckSquare className="w-4 h-4 text-inherit" />
                  <span>Task Entry</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  {openMenus.tasks ? <ChevronDown className="w-3.5 h-3.5 text-inherit" /> : <ChevronRight className="w-3.5 h-3.5 text-inherit" />}
                </div>
              </button>

              {openMenus.tasks && (
                <div className="ml-3 pl-3 border-l border-white/15 mt-1 space-y-0.5">
                  {canAccess('tasks-directory') && <button
                    onClick={() => handleNav('task-entry', '')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'task-entry' || activeTab === 'tasks') && !activeSubTab
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <List className="w-3.5 h-3.5 text-inherit" />
                    <span>Technical Tasks</span>
                  </button>}

                  {canAccess('tasks-projects') && <button
                    onClick={() => handleNav('projects', '')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'projects' || activeTab === 'project-management'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <FolderGit2 className="w-3.5 h-3.5 text-inherit" />
                    <span>Projects & Milestones</span>
                  </button>}

                  {canAccess('tasks-logs') && <button
                    onClick={() => handleNav('task-entry', 'tasks-in-progress')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'task-entry' || activeTab === 'tasks') && activeSubTab === 'tasks-in-progress'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 text-inherit" />
                    <span>Developer Logs</span>
                  </button>}
                </div>
              )}
            </div>
          )}

          {/* 6. Pending List (Actionable pending items, overdue tasks, filters, and exports) */}
          {canAccess('pending') && (
            <div className="pt-0.5">
              <button
                onClick={() => toggleMenu('pending')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  (activeTab === 'pending' || activeTab === 'pending-list')
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <AlertCircle className="w-4 h-4 text-inherit" />
                  <span>Pending List</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  {(pendingActionsCount + overdueTasksCount) > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                      {pendingActionsCount + overdueTasksCount}
                    </span>
                  )}
                  {openMenus.pending ? <ChevronDown className="w-3.5 h-3.5 text-inherit" /> : <ChevronRight className="w-3.5 h-3.5 text-inherit" />}
                </div>
              </button>

              {openMenus.pending && (
                <div className="ml-3 pl-3 border-l border-white/15 mt-1 space-y-0.5">
                  {canAccess('pending-actions') && <button
                    onClick={() => handleNav('pending', 'pending-actions')}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'pending' || activeTab === 'pending-list') && (activeSubTab === 'pending-actions' || !activeSubTab)
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <AlertCircle className="w-3.5 h-3.5 text-inherit" />
                      <span>Actionable Items</span>
                    </div>
                    {pendingActionsCount > 0 && (
                      <span className="text-[10px] text-rose-600 font-bold">{pendingActionsCount}</span>
                    )}
                  </button>}

                  {canAccess('pending-receivables') && <button
                    onClick={() => handleNav('pending', 'pending-receivables')}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'pending' || activeTab === 'pending-list') && activeSubTab === 'pending-receivables'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <CreditCard className="w-3.5 h-3.5 text-inherit" />
                      <span>Outstanding Receivables</span>
                    </div>
                  </button>}

                  {canAccess('pending-tasks') && <button
                    onClick={() => handleNav('pending', 'pending-tasks')}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'pending' || activeTab === 'pending-list') && activeSubTab === 'pending-tasks'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <Clock className="w-3.5 h-3.5 text-inherit" />
                      <span>Overdue Tasks</span>
                    </div>
                    {overdueTasksCount > 0 && (
                      <span className="text-[10px] text-amber-600 font-bold">{overdueTasksCount}</span>
                    )}
                  </button>}
                </div>
              )}
            </div>
          )}

          {/* 7. AMC List (AMC contracts, expiry tracking, renewals, date filter, and export) */}
          {canAccess('amc') && (
            <div className="pt-0.5">
              <button
                onClick={() => toggleMenu('amc')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  (activeTab === 'amc' || activeTab === 'amc-list')
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <ShieldCheck className="w-4 h-4 text-inherit" />
                  <span>AMC List</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  {openMenus.amc ? <ChevronDown className="w-3.5 h-3.5 text-inherit" /> : <ChevronRight className="w-3.5 h-3.5 text-inherit" />}
                </div>
              </button>

              {openMenus.amc && (
                <div className="ml-3 pl-3 border-l border-white/15 mt-1 space-y-0.5">
                  {canAccess('amc-active') && <button
                    onClick={() => handleNav('amc', 'amc-active')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'amc' || activeTab === 'amc-list') && (activeSubTab === 'amc-active' || !activeSubTab)
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5 text-inherit" />
                    <span>AMC Contracts</span>
                  </button>}

                  {canAccess('amc-expiring') && <button
                    onClick={() => handleNav('amc', 'amc-expiring')}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'amc' || activeTab === 'amc-list') && activeSubTab === 'amc-expiring'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <Clock className="w-3.5 h-3.5 text-inherit" />
                      <span>Expiry Tracking</span>
                    </div>
                    {expiringAMCCount > 0 && (
                      <span className="text-[10px] text-amber-700 font-bold">{expiringAMCCount}</span>
                    )}
                  </button>}

                  {canAccess('amc-logs') && <button
                    onClick={() => handleNav('amc', 'amc-logs')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      (activeTab === 'amc' || activeTab === 'amc-list') && activeSubTab === 'amc-logs'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 text-inherit" />
                    <span>Service Logs</span>
                  </button>}
                </div>
              )}
            </div>
          )}

          {/* 8. HRMS (Employee profiles, attendance, role-based access, and login controls) */}
          {canAccess('hrms') && (
            <div className="pt-0.5">
              <button
                onClick={() => toggleMenu('hrms')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'hrms'
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <UserCheck className="w-4 h-4 text-inherit" />
                  <span>HRMS</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  {openMenus.hrms ? <ChevronDown className="w-3.5 h-3.5 text-inherit" /> : <ChevronRight className="w-3.5 h-3.5 text-inherit" />}
                </div>
              </button>

              {openMenus.hrms && (
                <div className="ml-3 pl-3 border-l border-white/15 mt-1 space-y-0.5">
                  {canAccess('hrms-employees') && <button
                    onClick={() => handleNav('hrms', 'hrms-master')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'hrms' && (activeSubTab === 'hrms-master' || !activeSubTab)
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5 text-inherit" />
                    <span>Employee Profiles</span>
                  </button>}

                  {canAccess('hrms-attendance') && <button
                    onClick={() => handleNav('hrms', 'hrms-attendance')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'hrms' && activeSubTab === 'hrms-attendance'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 text-inherit" />
                    <span>Attendance</span>
                  </button>}

                  {canAccess('hrms-leaves') && <button
                    onClick={() => handleNav('hrms', 'hrms-leaves')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'hrms' && activeSubTab === 'hrms-leaves'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 text-inherit" />
                    <span>Leave Requests</span>
                  </button>}

                  {canAccess('hrms-payroll') && <button
                    onClick={() => handleNav('hrms', 'hrms-payroll')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'hrms' && activeSubTab === 'hrms-payroll'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <DollarSign className="w-3.5 h-3.5 text-inherit" />
                    <span>Payroll</span>
                  </button>}

                </div>
              )}
            </div>
          )}

          {/* 9. Reports (Executive summary, financial summaries, and data exports) */}
          {canAccess('reports') && (
            <div className="pt-0.5">
              <button
                onClick={() => toggleMenu('reports')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'reports'
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <BarChart3 className="w-4 h-4 text-inherit" />
                  <span>Reports</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  {openMenus.reports ? <ChevronDown className="w-3.5 h-3.5 text-inherit" /> : <ChevronRight className="w-3.5 h-3.5 text-inherit" />}
                </div>
              </button>

              {openMenus.reports && (
                <div className="ml-3 pl-3 border-l border-white/15 mt-1 space-y-0.5">
                  {canAccess('reports-enquiry') && <button
                    onClick={() => handleNav('reports', 'reports-enquiry')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'reports' && (activeSubTab === 'reports-enquiry' || !activeSubTab)
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 text-inherit" />
                    <span>Enquiry Report</span>
                  </button>}

                  {canAccess('reports-client') && <button
                    onClick={() => handleNav('reports', 'reports-client')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'reports' && activeSubTab === 'reports-client'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 text-inherit" />
                    <span>Client Report</span>
                  </button>}

                  {canAccess('reports-pending') && <button
                    onClick={() => handleNav('reports', 'reports-pending')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'reports' && activeSubTab === 'reports-pending'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-inherit" />
                    <span>Pending & AMC</span>
                  </button>}

                  {canAccess('reports-daily') && <button
                    onClick={() => handleNav('reports', 'reports-daily')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'reports' && activeSubTab === 'reports-daily'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 text-inherit" />
                    <span>Daily Activity</span>
                  </button>}

                  {canAccess('reports-summary') && <button
                    onClick={() => handleNav('reports', 'reports-summary')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'reports' && activeSubTab === 'reports-summary'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-inherit" />
                    <span>BI Summary</span>
                  </button>}

                  {canAccess('reports-gst') && <button
                    onClick={() => handleNav('reports', 'reports-gst')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'reports' && activeSubTab === 'reports-gst'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 text-inherit" />
                    <span>GST Reports</span>
                  </button>}
                </div>
              )}
            </div>
          )}

          {/* 10. Accounts (Cash/Bank ledgers, vouchers, daybook, trial balance, P&L, balance sheet) */}
          {canAccess('accounts') && (
            <div className="pt-0.5">
              <button
                onClick={() => toggleMenu('accounts')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'accounts'
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Wallet className="w-4 h-4 text-inherit" />
                  <span>Accounts</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  {openMenus.accounts ? <ChevronDown className="w-3.5 h-3.5 text-inherit" /> : <ChevronRight className="w-3.5 h-3.5 text-inherit" />}
                </div>
              </button>

              {openMenus.accounts && (
                <div className="ml-3 pl-3 border-l border-white/15 mt-1 space-y-0.5">
                  {canAccess('accounts-ledgers') && <button
                    onClick={() => handleNav('accounts', 'accounts-ledgers')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'accounts' && (activeSubTab === 'accounts-ledgers' || !activeSubTab)
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-inherit" />
                    <span>Ledgers</span>
                  </button>}

                  {canAccess('accounts-vouchers') && <button
                    onClick={() => handleNav('accounts', 'accounts-vouchers')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'accounts' && activeSubTab === 'accounts-vouchers'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 text-inherit" />
                    <span>Vouchers</span>
                  </button>}

                  {canAccess('accounts-daybook') && <button
                    onClick={() => handleNav('accounts', 'accounts-daybook')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'accounts' && activeSubTab === 'accounts-daybook'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 text-inherit" />
                    <span>Day Book</span>
                  </button>}

                  {canAccess('accounts-cashbank') && <button
                    onClick={() => handleNav('accounts', 'accounts-cashbank')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'accounts' && activeSubTab === 'accounts-cashbank'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5 text-inherit" />
                    <span>Cash & Bank</span>
                  </button>}

                  {canAccess('accounts-trialbalance') && <button
                    onClick={() => handleNav('accounts', 'accounts-trialbalance')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'accounts' && activeSubTab === 'accounts-trialbalance'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Scale className="w-3.5 h-3.5 text-inherit" />
                    <span>Trial Balance</span>
                  </button>}

                  {canAccess('accounts-pnl') && <button
                    onClick={() => handleNav('accounts', 'accounts-pnl')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'accounts' && activeSubTab === 'accounts-pnl'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-inherit" />
                    <span>Profit & Loss</span>
                  </button>}

                  {canAccess('accounts-balancesheet') && <button
                    onClick={() => handleNav('accounts', 'accounts-balancesheet')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'accounts' && activeSubTab === 'accounts-balancesheet'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <PieChart className="w-3.5 h-3.5 text-inherit" />
                    <span>Balance Sheet</span>
                  </button>}
                </div>
              )}
            </div>
          )}

          {/* 11. Settings */}
          {canAccess('settings') && (
            <div className="pt-0.5">
              <button
                onClick={() => {
                  toggleMenu('settings');
                  handleNav('settings');
                }}
                aria-expanded={openMenus.settings}
                aria-controls="sidebar-settings-subroutes"
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'settings'
                    ? 'bg-[#edf5fb] text-[#0a2552] font-bold border-l-2 border-[#0a2552] shadow-xs'
                    : 'text-white hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Settings className="w-4 h-4 text-inherit" />
                  <span>Settings</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="text-[10px] text-slate-300 font-medium">Config</span>
                  {openMenus.settings ? <ChevronDown className="w-3.5 h-3.5 text-inherit" /> : <ChevronRight className="w-3.5 h-3.5 text-inherit" />}
                </div>
              </button>

              {openMenus.settings && (
                <div id="sidebar-settings-subroutes" className="ml-3 pl-3 border-l border-white/15 mt-1 space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                  {canAccess('settings-profile') && <button
                    onClick={() => handleNav('settings', 'settings-profile')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'settings' && (activeSubTab === 'settings-profile' || !activeSubTab)
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 text-inherit" />
                    <span className="truncate">Company Profile & Branding</span>
                  </button>}

                  {canAccess('settings-tax') && <button
                    onClick={() => handleNav('settings', 'settings-tax')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'settings' && activeSubTab === 'settings-tax'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Landmark className="w-3.5 h-3.5 text-inherit" />
                    <span className="truncate">Taxation & Bank Details</span>
                  </button>}

                  {canAccess('settings-terms') && <button
                    onClick={() => handleNav('settings', 'settings-terms')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'settings' && activeSubTab === 'settings-terms'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 text-inherit" />
                    <span className="truncate">Terms & Quotation Config</span>
                  </button>}

                  {canAccess('settings-whatsapp') && <button
                    onClick={() => handleNav('settings', 'settings-whatsapp')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'settings' && activeSubTab === 'settings-whatsapp'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-inherit" />
                    <span className="truncate">Meta & WhatsApp Cloud API</span>
                  </button>}

                  {canAccess('settings-backup') && <button
                    onClick={() => handleNav('settings', 'settings-backup')}
                    className={`w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'settings' && activeSubTab === 'settings-backup'
                        ? 'bg-[#edf5fb] text-[#0a2552] font-semibold border-l-2 border-[#0a2552]'
                        : 'text-white hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-inherit" />
                    <span className="truncate">Database Backup & Audit</span>
                  </button>}
                </div>
              )}
            </div>
          )}

          </nav>
        </div>

        {/* Pinned System Footer */}
        <div className="p-3 border-t border-white/10 bg-[#0a2552] shrink-0 lg:w-64 lg:min-w-[16rem]">
          <div className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-[#123568] border border-white/10">
            <div>
              <p className="font-semibold text-white text-[11px]">Harix Tech Solutions</p>
              <p className="text-[10px] text-slate-300">Enterprise 360 Ecosystem</p>
            </div>
            <span className="flex h-2 w-2 relative" aria-label="System online">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;








