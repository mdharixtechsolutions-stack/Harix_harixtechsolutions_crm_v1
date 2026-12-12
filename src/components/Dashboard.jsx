import React, { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { KPICards } from './KPICards';
import { canAccessScreen, isSuperAdmin } from '../utils/accessControl';
import dashboardBackground from '../../assets/bg_image.png';
import { 
  Inbox, 
  Wallet, 
  Users, 
  Clock, 
  CheckSquare, 
  AlertCircle, 
  Banknote, 
  Building, 
  TrendingUp, 
  ArrowUpRight, 
  CalendarCheck, 
  DollarSign, 
  PieChart, 
  FileText,
  Target,
  ArrowRight,
  ShieldCheck,
  PhoneCall,
  CheckCircle2,
  Code2,
  BarChart3,
  Gift
} from 'lucide-react';

export const Dashboard = ({ onOpenNewEnquiry, onOpenNewTask }) => {
  const { 
    enquiries = [], 
    customers = [], 
    amcContracts = [], 
    tasks = [], 
    invoices = [], 
    vouchers = [],
    ledgers = [],
    followUps = [], 
    taskOptions = { employees: [] },
    navigateTo,
    currentUser = {} 
  } = useApp();

  const safeEnquiries = Array.isArray(enquiries) ? enquiries : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];
  const safeAmcContracts = Array.isArray(amcContracts) ? amcContracts : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeVouchers = Array.isArray(vouchers) ? vouchers : [];
  const safeLedgers = Array.isArray(ledgers) ? ledgers : [];
  const safeFollowUps = Array.isArray(followUps) ? followUps : [];
  const canViewExecutiveDashboard = isSuperAdmin(currentUser);

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const sections = document.querySelectorAll('[data-dashboard-reveal]');
    if (!sections.length) return undefined;

    const revealClasses = ['opacity-0', 'translate-y-2', 'transition-[opacity,transform]', 'duration-500', 'ease-out'];
    sections.forEach(section => section.classList.add(...revealClasses));

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove('opacity-0', 'translate-y-2');
        entry.target.classList.add('opacity-100', 'translate-y-0');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });

    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];

  // 1. KPI 1: Today's Enquiry
  const todayEnquiries = safeEnquiries.filter(e => 
    e.date === todayStr || (e.createdAt && e.createdAt.startsWith(todayStr))
  ).length;

  // 2. KPI 2: Total Enquiries
  const totalEnquiries = safeEnquiries.length;

  // 3. KPI 3: Total Clients
  const totalClients = safeCustomers.length;

  // 4. KPI 4: Today's Reminders
  const todayReminders = safeFollowUps.filter(f => 
    f.date === todayStr || f.status === 'Pending'
  ).length;

  // 5. KPI 5: Today's Tasks
  const todayTasks = safeTasks.filter(t => 
    t.deadline === todayStr || t.dueDate === todayStr || t.status === 'Open'
  ).length;

  // 6. KPI 6: Pending Tasks
  const pendingTasks = safeTasks.filter(t => t.status !== 'Completed').length;

  // 7. KPI 7: Cash in Hand (₹)
  const cashLedger = safeLedgers.find(l => 
    (l.group === 'Cash-in-hand' || l.name?.toLowerCase().includes('cash'))
  );
  const cashInHand = cashLedger?.currentBalance || 0;

  // 8. KPI 8: Bank Balance (₹)
  const bankLedgers = safeLedgers.filter(l => l.group === 'Bank Accounts');
  const bankBalance = bankLedgers.reduce((sum, l) => sum + (l.currentBalance || 0), 0);

  // Financial & Performance Metrics
  // A. Month-on-Month Target Value vs Actual
  const monthlyTarget = 2500000; // ₹25,00,000
  const monthlyActual = 1895000; // ₹18,95,000
  const targetAchievedPct = Math.round((monthlyActual / monthlyTarget) * 100);

  const momHistory = [
    { month: 'May 2026', target: 2000000, actual: 1920000, pct: 96 },
    { month: 'Jun 2026', target: 2200000, actual: 2150000, pct: 98 },
    { month: 'Jul 2026', target: 2200000, actual: 2080000, pct: 94 },
    { month: 'Aug 2026', target: 2500000, actual: 2420000, pct: 97 },
    { month: 'Sep 2026 (Cur)', target: 2500000, actual: 1895000, pct: 76 }
  ];

  // B. Total Project Value
  const clientOrderValue = safeCustomers.reduce((s, c) => s + (c.totalOrdersValue || 0), 0);
  const pipelineValue = safeEnquiries.filter(e => e.status !== 'Lost' && e.status !== 'Converted').reduce((s, e) => s + (e.quotationValue || e.budget || 0), 0);
  const totalProjectValue = clientOrderValue + pipelineValue;

  // C. Total Collections Value (Month & Year to Date)
  const mtdCollections = 945000; // Month to Date
  const ytdCollections = 6850000; // Year to Date

  // D. Marketing & Sales Team Performance Data (Today's Activity & Targets)
  const marketingTeamPerformance = [
    {
      id: 'mkt-1',
      name: 'Anand V',
      designation: 'Senior Business Development Lead',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
      todayNewCalls: 14,
      todayOldCalls: 22,
      todaySalesClosed: 450000,
      monthlyTarget: 1000000,
      achievedProjectValue: 850000,
      newCollections: 520000,
      pendingCollections: 330000,
    },
    {
      id: 'mkt-2',
      name: 'Kaviya M',
      designation: 'Enterprise Sales Specialist',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
      todayNewCalls: 18,
      todayOldCalls: 25,
      todaySalesClosed: 180000,
      monthlyTarget: 600000,
      achievedProjectValue: 540000,
      newCollections: 380000,
      pendingCollections: 160000,
    },
    {
      id: 'mkt-3',
      name: 'Karthik S',
      designation: 'Corporate Accounts Lead',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      todayNewCalls: 11,
      todayOldCalls: 16,
      todaySalesClosed: 650000,
      monthlyTarget: 1200000,
      achievedProjectValue: 1120000,
      newCollections: 750000,
      pendingCollections: 370000,
    },
    {
      id: 'mkt-4',
      name: 'Suresh M',
      designation: 'Territory Business Executive',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      todayNewCalls: 16,
      todayOldCalls: 20,
      todaySalesClosed: 220000,
      monthlyTarget: 700000,
      achievedProjectValue: 595000,
      newCollections: 410000,
      pendingCollections: 185000,
    }
  ];

  // Technical workload is derived from active staff and the SQL-backed task list.
  const technicalTeamPerformance = (Array.isArray(taskOptions?.employees) ? taskOptions.employees : []).map(employee => {
    const memberTasks = safeTasks.filter(task => {
      const assignedId = String(task.assignedToId || task.assigned_to_id || '');
      if (assignedId) return assignedId === String(employee.id);
      return String(task.assignedToName || task.assigned_to_name || '').trim().toLowerCase()
        === String(employee.name || '').trim().toLowerCase();
    });
    return {
      ...employee,
      assignedTasks: memberTasks.length,
      tasksCompleted: memberTasks.filter(task => task.status === 'Completed').length,
      inProgressTasks: memberTasks.filter(task => task.status === 'In Progress').length
    };
  });

  // Calculated Summary Totals
  const totalMktNewCalls = marketingTeamPerformance.reduce((s, m) => s + m.todayNewCalls, 0);
  const totalMktOldCalls = marketingTeamPerformance.reduce((s, m) => s + m.todayOldCalls, 0);
  const totalMktSalesClosed = marketingTeamPerformance.reduce((s, m) => s + m.todaySalesClosed, 0);

  const totalTechAssigned = technicalTeamPerformance.reduce((s, t) => s + t.assignedTasks, 0);
  const totalTechCompleted = technicalTeamPerformance.reduce((s, t) => s + t.tasksCompleted, 0);
  const totalTechPending = totalTechAssigned - totalTechCompleted;

  const totalMonthlyTarget = marketingTeamPerformance.reduce((s, m) => s + m.monthlyTarget, 0);
  const totalAchievedProjectValue = marketingTeamPerformance.reduce((s, m) => s + m.achievedProjectValue, 0);
  const totalNewCollections = marketingTeamPerformance.reduce((s, m) => s + m.newCollections, 0);
  const totalPendingCollections = marketingTeamPerformance.reduce((s, m) => s + m.pendingCollections, 0);
  const overallTargetAchievementPct = Math.round((totalAchievedProjectValue / totalMonthlyTarget) * 100);

  return (
    <div className="w-full min-w-0 space-y-5 pb-8 pt-0 text-slate-800">
      <div
        data-dashboard-reveal
        className="relative -mx-3 space-y-4 bg-[#eef4fc] px-3 pb-5 pt-3 sm:-mx-4 sm:px-4 lg:-mx-5 lg:px-5"
        style={{ backgroundImage: `url(${dashboardBackground})`, backgroundSize: 'cover', backgroundPosition: 'center top' }}
      >
      {/* Welcome Banner */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/70 bg-white/75 px-4 py-4 text-[#102b59] shadow-sm backdrop-blur-sm sm:px-5 xl:flex-row xl:items-center">
        <div>
          <div className="mb-1 flex items-center text-[11px] font-bold uppercase tracking-[0.16em] text-[#1768ff]">
            <span>Harix Tech Solutions CRM • Command Center</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#101828] sm:text-3xl lg:text-[34px]">
            Welcome back, {currentUser?.name || 'Administrator'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Role: <strong className="text-[#213f72] font-bold">{currentUser?.role || 'Admin'}</strong> • {currentUser?.designation || 'Leader'} • {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
          {canAccessScreen(currentUser, 'crm-enquiries') && <button
            onClick={() => navigateTo('crm', 'enquiry-entry')}
            className="flex items-center space-x-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#102b59] shadow-sm transition hover:border-blue-200 hover:bg-blue-50"
          >
            <BarChart3 className="w-4 h-4 text-[#1768bc]" />
            <span>New Enquiry</span>
          </button>}
          {canAccessScreen(currentUser, 'tasks-directory') && <button
            onClick={() => navigateTo('task', '')}
            className="flex items-center space-x-2 whitespace-nowrap rounded-xl bg-[#1768ff] px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-blue-700/20 transition hover:bg-[#125ce0]"
          >
            <CheckCircle2 className="w-4 h-4 text-white" />
            <span>Task Entry</span>
          </button>}
          {canAccessScreen(currentUser, 'accounts-vouchers') && <button
            onClick={() => navigateTo('accounts', 'accounts-vouchers')}
            className="flex items-center space-x-2 whitespace-nowrap rounded-xl bg-[#102b59] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#183c75]"
          >
            <Gift className="w-4 h-4 text-white" />
            <span>Voucher Entry</span>
          </button>}
        </div>
      </div>

      {/* 1. TOP ROW: 8 KPI SUMMARY CARDS */}
      <KPICards 
        todayEnquiries={todayEnquiries}
        totalEnquiries={totalEnquiries}
        totalClients={totalClients}
        todayReminders={todayReminders}
        todayTasks={todayTasks}
        pendingTasks={pendingTasks}
        cashInHand={cashInHand}
        bankBalance={bankBalance}
        onCardClick={(target, subTab) => navigateTo(target, subTab)}
      />
      </div>

      {canViewExecutiveDashboard && <>
      {/* 2. TEAM PERFORMANCE PANELS (TODAY'S ACTIVITY) */}
      <div data-dashboard-reveal className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left Panel: Marketing & Sales Team (Today's Activity) */}
        <div className="min-w-0 rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,35,75,0.06)] sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center space-x-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0a2552] text-white shadow-sm shadow-blue-950/20">
                <PhoneCall className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[15px] font-bold tracking-tight text-[#101828]">Marketing & Sales Team</h2>
                <p className="mt-0.5 text-xs text-slate-500">Today's calls, follow-ups, and closed deals</p>
              </div>
            </div>
            <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
              Today's Live Activity
            </span>
          </div>

          <div className="space-y-3">
            {marketingTeamPerformance.map((person) => (
              <div 
                key={person.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-3 transition duration-200 hover:border-blue-200 hover:bg-blue-50/30 hover:shadow-[0_6px_18px_rgba(23,104,255,0.08)] sm:p-3.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <img 
                      src={person.avatar} 
                      alt={person.name} 
                      className="h-10 w-10 rounded-full object-cover ring-2 ring-white shadow-sm"
                    />
                    <div>
                      <h4 className="text-[13px] font-bold text-[#101828]">{person.name}</h4>
                      <span className="text-[10px] text-slate-500">{person.designation}</span>
                    </div>
                  </div>
                  <span className="rounded-lg border border-emerald-100 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-800">
                    ₹{person.todaySalesClosed.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
                  <div className="rounded-xl bg-slate-50/80 px-1.5 py-2">
                    <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-500">New calls</span>
                    <strong className="font-mono text-sm font-bold text-[#1768ff]">{person.todayNewCalls}</strong>
                  </div>
                  <div className="rounded-xl bg-slate-50/80 px-1.5 py-2">
                    <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-500">Follow-ups</span>
                    <strong className="font-mono text-sm font-bold text-[#344054]">{person.todayOldCalls}</strong>
                  </div>
                  <div className="rounded-xl bg-slate-50/80 px-1.5 py-2">
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">Today Sales Closed</span>
                    <strong className="text-xs font-bold text-emerald-700 font-mono">₹{(person.todaySalesClosed / 1000).toFixed(0)}k</strong>
                  </div>
                </div>
              </div>
            ))}

            {/* Marketing Summary Footer */}
            <div className="flex flex-col justify-between gap-2 rounded-2xl bg-[#102b59] p-3.5 text-xs text-white sm:flex-row sm:items-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-100">Team totals today</span>
              <div className="flex items-center space-x-3 text-xs font-mono font-bold flex-wrap">
                <span className="text-blue-100">New calls: <strong className="text-white">{totalMktNewCalls}</strong></span>
                <span>•</span>
                <span className="text-blue-100">Follow-ups: <strong className="text-white">{totalMktOldCalls}</strong></span>
                <span>•</span>
                <span className="text-emerald-300">Closed: ₹{totalMktSalesClosed.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Technical Team (Today's Activity) */}
        <div className="min-w-0 rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,35,75,0.06)] sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center space-x-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0a2552] text-white shadow-sm shadow-blue-950/20">
                <Code2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[15px] font-bold tracking-tight text-[#101828]">Technical Team</h2>
                <p className="mt-0.5 text-xs text-slate-500">Live workload from active staff and saved tasks</p>
              </div>
            </div>
            <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
              Sprint Resolution
            </span>
          </div>

          <div className="space-y-3">
            {technicalTeamPerformance.length > 0 ? technicalTeamPerformance.map((person) => {
              const completionPct = person.assignedTasks ? Math.round((person.tasksCompleted / person.assignedTasks) * 100) : 0;
              return (
                <div 
                  key={person.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-3 transition duration-200 hover:border-blue-200 hover:bg-blue-50/30 hover:shadow-[0_6px_18px_rgba(23,104,255,0.08)] sm:p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                      {person.avatar ? (
                        <img src={person.avatar} alt={person.name} className="h-10 w-10 rounded-full object-cover ring-2 ring-white shadow-sm" />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 ring-2 ring-white shadow-sm">
                          {String(person.name || '?').split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()}
                        </div>
                      )}
                      <div>
                        <h4 className="text-[13px] font-bold text-[#101828]">{person.name}</h4>
                        <span className="text-[10px] text-slate-500">{person.designation}</span>
                      </div>
                    </div>
                    <span className="rounded-lg border border-blue-100 bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-bold text-blue-800">
                      {completionPct}% Complete
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
                    <div className="rounded-xl bg-slate-50/80 px-1.5 py-2">
                      <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-500">Assigned</span>
                      <strong className="font-mono text-sm font-bold text-[#344054]">{person.assignedTasks}</strong>
                    </div>
                    <div className="rounded-xl bg-slate-50/80 px-1.5 py-2">
                      <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-500">Completed</span>
                      <strong className="font-mono text-sm font-bold text-emerald-700">{person.tasksCompleted}</strong>
                    </div>
                    <div className="rounded-xl bg-slate-50/80 px-1.5 py-2">
                      <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-500">In progress</span>
                      <strong className="font-mono text-sm font-bold text-amber-600">{person.inProgressTasks}</strong>
                    </div>
                  </div>
                </div>
              );
            }) : (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                No active staff records are available.
              </div>
            )}

            {/* Technical Summary Footer */}
            <div className="flex flex-col justify-between gap-2 rounded-2xl bg-[#102b59] p-3.5 text-xs text-white sm:flex-row sm:items-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-100">Team task totals</span>
              <div className="flex items-center space-x-3 text-xs font-mono font-bold flex-wrap">
                <span className="text-blue-100">Assigned: <strong className="text-white">{totalTechAssigned}</strong></span>
                <span>•</span>
                <span className="text-emerald-300">Completed: {totalTechCompleted}</span>
                <span>•</span>
                <span className="text-amber-200">Pending: {totalTechPending}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. MONTHLY TARGET TABLE (Positioned Below Team Panels) */}
      <div data-dashboard-reveal className="min-w-0 rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,35,75,0.06)] sm:p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center space-x-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#102b59] text-white shadow-sm shadow-blue-950/20">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-[#101828]">Marketing Team Monthly Targets & Collections</h2>
              <p className="mt-0.5 text-xs text-slate-500">Target attainment, project value, and collection status</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <span className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 font-mono text-xs font-bold text-blue-800">
              Portfolio Achievement: {overallTargetAchievementPct}%
            </span>
          </div>
        </div>

        {/* Responsive Table with horizontal scroll support */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[850px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#102b59] bg-[#102b59] font-semibold text-white">
                <th className="p-3.5">Marketing Person Name</th>
                <th className="p-3.5 text-right">Monthly Target (₹)</th>
                <th className="p-3.5 text-right">Achieved Project Value (₹)</th>
                <th className="p-3.5 text-right">New Collections (₹)</th>
                <th className="p-3.5 text-right">Pending Collections (₹)</th>
                <th className="p-3.5 text-center">Achievement (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {marketingTeamPerformance.map((person) => {
                const pct = Math.round((person.achievedProjectValue / person.monthlyTarget) * 100);
                return (
                  <tr key={person.id} className="transition-colors hover:bg-blue-50/60">
                    <td className="p-3.5">
                      <div className="flex items-center space-x-2.5">
                        <img 
                          src={person.avatar} 
                          alt={person.name} 
                          className="w-7 h-7 rounded-full object-cover border border-slate-200"
                        />
                        <div>
                          <strong className="font-bold text-slate-900 block">{person.name}</strong>
                          <span className="text-[10px] text-slate-400">{person.designation}</span>
                        </div>
                      </div>
                    </td>

                    <td className="p-3.5 text-right font-mono font-semibold text-slate-700">
                      ₹{person.monthlyTarget.toLocaleString('en-IN')}
                    </td>

                    <td className="p-3.5 text-right font-mono font-bold text-blue-900">
                      ₹{person.achievedProjectValue.toLocaleString('en-IN')}
                    </td>

                    <td className="p-3.5 text-right font-mono font-bold text-emerald-700">
                      ₹{person.newCollections.toLocaleString('en-IN')}
                    </td>

                    <td className="p-3.5 text-right font-mono font-bold text-rose-600">
                      ₹{person.pendingCollections.toLocaleString('en-IN')}
                    </td>

                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center space-x-2">
                        <div className="w-16 bg-slate-100 h-2 rounded-full overflow-hidden hidden sm:block">
                          <div 
                            className={`h-full rounded-full ${
                              pct >= 90 ? 'bg-emerald-500' : pct >= 75 ? 'bg-blue-600' : 'bg-amber-500'
                            }`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                          pct >= 90 ? 'bg-emerald-100 text-emerald-800' :
                          pct >= 75 ? 'bg-blue-100 text-blue-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {pct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                <td className="p-3.5 uppercase text-[11px] text-slate-600 font-extrabold">
                  Team Cumulative Total
                </td>
                <td className="p-3.5 text-right font-mono text-xs">
                  ₹{totalMonthlyTarget.toLocaleString('en-IN')}
                </td>
                <td className="p-3.5 text-right font-mono text-xs text-blue-900">
                  ₹{totalAchievedProjectValue.toLocaleString('en-IN')}
                </td>
                <td className="p-3.5 text-right font-mono text-xs text-emerald-800">
                  ₹{totalNewCollections.toLocaleString('en-IN')}
                </td>
                <td className="p-3.5 text-right font-mono text-xs text-rose-700">
                  ₹{totalPendingCollections.toLocaleString('en-IN')}
                </td>
                <td className="p-3.5 text-center">
                  <span className="rounded-full bg-[#102b59] px-2.5 py-1 font-mono text-xs font-extrabold text-white shadow-sm">
                    {overallTargetAchievementPct}% Avg
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* 4. FINANCIAL & PERFORMANCE SECTION (Below KPI Cards & Team Panels) */}
      <div data-dashboard-reveal className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Card 1: Month-on-Month Target Value vs Actual */}
        <div className="min-w-0 rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,35,75,0.06)] sm:p-5">
          <div className="-mx-4 -mt-4 mb-4 flex items-center justify-between gap-3 rounded-[24px_999px_999px_24px] bg-[#0a2552] px-4 py-3.5 text-white shadow-sm sm:-mx-5 sm:-mt-5 sm:px-5">
            <div className="flex items-center space-x-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white"><Target className="h-4 w-4" /></span>
              <h2 className="text-[15px] font-bold tracking-tight text-white">MoM Target vs Actual</h2>
            </div>
            <span className="rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white">
              September 2026
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-xs text-slate-500">Current Month Target:</span>
                <div className="text-lg font-bold text-slate-800">₹{(monthlyTarget || 0).toLocaleString('en-IN')}</div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500">Actual Revenue:</span>
                <div className="text-lg font-bold text-emerald-600">₹{(monthlyActual || 0).toLocaleString('en-IN')}</div>
              </div>
            </div>

            {/* Target Progress Bar */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                <span>Monthly Target Achievement</span>
                <span className="font-bold text-[#0a2552]">{targetAchievedPct}%</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div 
                  className="h-full rounded-full bg-[#0a2552] transition-all duration-500"
                  style={{ width: `${Math.min(100, targetAchievedPct)}%` }}
                />
              </div>
            </div>

            {/* MoM 5-Month Mini Trend Bars */}
            <div className="pt-2 border-t border-slate-100">
              <div className="text-[11px] font-bold text-slate-400 mb-2 uppercase">Past 5 Months Performance</div>
              <div className="space-y-2">
                {momHistory.map((m, idx) => (
                  <div key={idx} className="flex items-center text-xs">
                    <span className="w-24 text-slate-500 font-medium text-[11px] truncate">{m.month}</span>
                    <div className="flex-1 bg-slate-100 h-2 rounded-full mx-2 overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${m.pct >= 90 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                        style={{ width: `${m.pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-700 w-16 text-right">
                      ₹{(m.actual / 100000).toFixed(1)}L ({m.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Total Project Value */}
        <div className="min-w-0 rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,35,75,0.06)] sm:p-5">
          <div className="-mx-4 -mt-4 mb-4 flex items-center justify-between gap-3 rounded-[24px_999px_999px_24px] bg-[#0a2552] px-4 py-3.5 text-white shadow-sm sm:-mx-5 sm:-mt-5 sm:px-5">
            <div className="flex items-center space-x-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white"><TrendingUp className="h-4 w-4" /></span>
              <h2 className="text-[15px] font-bold tracking-tight text-white">Total Project Value</h2>
            </div>
            <button 
              onClick={() => navigateTo('client', '')}
              className="rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Client Master →
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-xs text-slate-500">Cumulative Portfolio Valuation:</span>
              <div className="text-2xl font-bold text-blue-900 mt-1">
                ₹{(totalProjectValue || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Active Client Contracts + Qualified CRM Pipeline
              </p>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
              <div className="flex items-center justify-between rounded-2xl border border-blue-100 bg-blue-50/70 p-3">
                <div>
                  <div className="font-bold text-blue-950">Active Clients Order Value</div>
                  <div className="text-[10px] text-blue-700">{safeCustomers.length} Verified Customer Projects</div>
                </div>
                <div className="text-right text-sm font-bold text-[#102b59]">
                  ₹{(clientOrderValue || 0).toLocaleString('en-IN')}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-blue-100 bg-blue-50/70 p-3">
                <div>
                  <div className="font-bold text-[#102b59]">In-Pipeline Quotations</div>
                  <div className="text-[10px] text-blue-700">High-probability RFPs & Commercials</div>
                </div>
                <div className="text-right text-sm font-bold text-[#102b59]">
                  ₹{(pipelineValue || 0).toLocaleString('en-IN')}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-600">
                <span>Active AMC Annual Value</span>
                <span className="font-bold text-slate-800">
                  ₹{safeAmcContracts.reduce((s, a) => s + (a.amcAmount || a.contractAmount || 0), 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Total Collections Value (Month & Year to Date) */}
        <div className="min-w-0 rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,35,75,0.06)] sm:p-5">
          <div className="-mx-4 -mt-4 mb-4 flex items-center justify-between gap-3 rounded-[24px_999px_999px_24px] bg-[#0a2552] px-4 py-3.5 text-white shadow-sm sm:-mx-5 sm:-mt-5 sm:px-5">
            <div className="flex items-center space-x-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white"><DollarSign className="h-4 w-4" /></span>
              <h2 className="text-[15px] font-bold tracking-tight text-white">Total Collections Value</h2>
            </div>
            <button 
              onClick={() => navigateTo('accounts', 'accounts-outstanding')}
              className="rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Receivables →
            </button>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Month to Date (MTD)</span>
                <div className="text-lg font-bold text-emerald-900 mt-1">
                  ₹{(mtdCollections || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-emerald-600 font-medium mt-0.5">September 2026</div>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Year to Date (YTD)</span>
                <div className="mt-1 text-lg font-bold text-emerald-900">
                  ₹{(ytdCollections || 0).toLocaleString('en-IN')}
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-emerald-600">FY 2026 - 2027</div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Collections Realization Ratio:</span>
                <span className="font-bold text-emerald-600">92.4%</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Direct Invoiced Billings:</span>
                <span className="font-semibold text-slate-800">
                  ₹{safeInvoices.reduce((s, i) => s + (i.paidAmount || 0), 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Outstanding Invoices + AMC Dues:</span>
                <span className="font-bold text-rose-600">
                  ₹{safeCustomers.reduce((s, c) => s + (c.pendingOutstanding || 0) + (c.amcDueAmount || 0), 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <button
              onClick={() => navigateTo('accounts', 'accounts-vouchers')}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-1.5"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Record New Payment Receipt</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Recent Enquiries & Active Engineering Tasks */}
      <div data-dashboard-reveal className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Recent Enquiries */}
        <div className="min-w-0 rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,35,75,0.06)] sm:p-5 lg:col-span-2">
          <div className="-mx-4 -mt-4 mb-4 flex items-center justify-between gap-3 rounded-[24px_999px_999px_24px] bg-[#0a2552] px-4 py-3.5 text-white shadow-sm sm:-mx-5 sm:-mt-5 sm:px-5">
            <div className="flex items-center space-x-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white"><Inbox className="h-4 w-4" /></span>
              <h2 className="text-[15px] font-bold tracking-tight text-white">Recent CRM Enquiries & Prospects</h2>
            </div>
            <button
              onClick={() => navigateTo('crm', 'enquiry-view')}
              className="rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              View All ({safeEnquiries.length}) →
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {safeEnquiries.slice(0, 5).map(enq => (
              <div key={enq.id} className="flex items-center justify-between rounded-xl px-2.5 py-3 transition hover:bg-blue-50/50">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-mono font-bold text-blue-600">{enq.enquiryNo}</span>
                    <span className="font-semibold text-[#101828]">{enq.companyName}</span>
                    {enq.totalBranches > 1 && (
                      <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-medium">
                        {enq.totalBranches} Branches
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[13px] text-slate-600">
                    Attn: <strong>{enq.customerName}</strong> • {enq.projectName || enq.interestedProduct}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Location: {enq.area ? `${enq.area}, ` : ''}{enq.district || 'Chennai'}, {enq.state || 'Tamil Nadu'}
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-bold text-emerald-600">
                    ₹{(enq.quotationValue || enq.budget || 0).toLocaleString('en-IN')}
                  </div>
                  <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    enq.status === 'New' ? 'bg-blue-100 text-blue-800' :
                    enq.status === 'Converted' ? 'bg-emerald-100 text-emerald-800' :
                    enq.status === 'Quotation Sent' ? 'bg-purple-100 text-purple-800' :
                    'bg-slate-100 text-slate-700'
                  }`}>
                    {enq.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right 1 Col: Urgent Pending Actions & Sprint Queue */}
        <div className="min-w-0 rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,35,75,0.06)] sm:p-5">
          <div className="-mx-4 -mt-4 mb-4 flex items-center justify-between gap-3 rounded-[24px_999px_999px_24px] bg-[#0a2552] px-4 py-3.5 text-white shadow-sm sm:-mx-5 sm:-mt-5 sm:px-5">
            <div className="flex items-center space-x-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white"><AlertCircle className="h-4 w-4" /></span>
              <h2 className="text-[15px] font-bold tracking-tight text-white">Sprint & Operational Queue</h2>
            </div>
            <button
              onClick={() => navigateTo('pending', 'pending-actions')}
              className="rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              View Queue →
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div 
              onClick={() => navigateTo('crm', 'enquiry-view')}
              className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 cursor-pointer hover:bg-amber-100 transition space-y-1"
            >
              <div className="flex justify-between text-[13px] font-bold text-amber-900">
                <span>Follow-Ups Scheduled</span>
                <span>{safeFollowUps.length} Due</span>
              </div>
              <p className="text-xs leading-relaxed text-amber-800">Scheduled client demos and quotation negotiations requiring outreach</p>
            </div>

            <div 
              onClick={() => navigateTo('task', '')}
              className="p-3 rounded-2xl bg-blue-50/80 border border-blue-200/80 cursor-pointer hover:bg-blue-100 transition space-y-1"
            >
              <div className="flex justify-between text-[13px] font-bold text-blue-900">
                <span>Active Sprint Tasks</span>
                <span>{pendingTasks} Modules</span>
              </div>
              <p className="text-xs leading-relaxed text-blue-800">Technical engineering sprint deliverables assigned to developers</p>
            </div>

            <div 
              onClick={() => navigateTo('amc', 'amc-expiring')}
              className="p-3 rounded-2xl bg-rose-50/80 border border-rose-200/80 cursor-pointer hover:bg-rose-100 transition space-y-1"
            >
              <div className="flex justify-between text-[13px] font-bold text-rose-900">
                <span>Expiring AMC Contracts</span>
                <span>{safeAmcContracts.filter(a => a.status === 'Expiring Soon' || a.status === 'Expired').length} Contracts</span>
              </div>
              <p className="text-xs leading-relaxed text-rose-800">Annual maintenance contracts expiring in 30 days requiring renewal</p>
            </div>
          </div>
        </div>
      </div>
      </>}
    </div>
  );
};

