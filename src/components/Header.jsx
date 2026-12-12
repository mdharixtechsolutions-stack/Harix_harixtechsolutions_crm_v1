import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { NotificationBell } from './NotificationBell';
import harixLogo from '../assets/logo-2-transparent.png';
import { 
  Search, 
  PlusCircle, 
  Clock, 
  UserCheck, 
  RefreshCw, 
  Sparkles, 
  Users, 
  Inbox, 
  ChevronRight,
  ChevronDown,
  LogOut,
  CheckCircle2
} from 'lucide-react';
import { CalendarDays } from 'lucide-react';
import { MyLeaveRequestsModal } from './HRMS/MyLeaveRequestsModal';
import { canAccessScreen } from '../utils/accessControl';

export const Header = ({ 
  onOpenNewEnquiry, 
  onOpenNewTask, 
  isMobileSidebarOpen = false,
  onToggleMobileSidebar,
  onOpenPunchModal
}) => {
  const { 
    currentUser = {}, 
    activeTab, 
    setActiveTab, 
    clockInEmployee, 
    punchOutEmployee,
    hasCheckedInToday,
    logout,
    attendance = [], 
    resetData 
  } = useApp();

  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [isMyLeaveOpen, setIsMyLeaveOpen] = useState(false);

  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const safeAttendance = Array.isArray(attendance) ? attendance : [];
  const userAttendance = safeAttendance.find(a => 
    (a.employeeId === currentUser?.id || a.employeeId === currentUser?.empCode || a.employeeName === currentUser?.name) && 
    a.date === todayStr
  );
  const isClockedIn = Boolean(hasCheckedInToday);
  const isClockedOut = Boolean(userAttendance && userAttendance.clockOut && userAttendance.clockOut !== '');
  const handlePunchIn = () => {
    if (onOpenPunchModal) onOpenPunchModal();
    else clockInEmployee(currentUser.id);
  };

  return (
    <header className="relative sticky top-0 z-30 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-3 py-2.5 shadow-[0_3px_14px_rgba(16,43,89,0.06)] before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-gradient-to-r before:from-[#102b59] before:via-[#1768ff] before:to-[#102b59] sm:flex-nowrap sm:px-6">
      {/* Left: Mobile Hamburger & Logo */}
      <div className="flex min-w-0 items-center space-x-2 sm:space-x-3">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-[#102b59] shadow-sm transition duration-200 hover:border-blue-200 hover:bg-blue-100 hover:shadow active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1768ff] focus-visible:ring-offset-2 lg:hidden"
          aria-label={isMobileSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMobileSidebarOpen}
          aria-controls="main-navigation-sidebar"
        >
          <span className="relative h-5 w-5" aria-hidden="true">
            <ChevronRight className={`absolute inset-0 h-5 w-5 transition-transform duration-300 ease-out ${isMobileSidebarOpen ? 'rotate-180' : 'rotate-0'}`} />
          </span>
        </button>

        <button
          type="button"
          className="flex min-w-0 items-center space-x-2 sm:space-x-2.5 cursor-pointer text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1768bc] focus-visible:ring-offset-2"
          onClick={() => setActiveTab('dashboard')}
          aria-label="Harix Tech home"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-blue-100 bg-white shadow-sm">
            <img src={harixLogo} alt="" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <span className="whitespace-nowrap text-base font-bold tracking-tight text-[#101828] sm:text-lg">
                Harix Tech
              </span>
              <span className="hidden rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1768ff] sm:inline-block">
                Software CRM
              </span>
            </div>
            <p className="text-[11px] text-slate-500 hidden md:block leading-tight">
              Enterprise CRM • Accounts • HRMS • AMC
            </p>
          </div>
        </button>
      </div>

      {/* Right: Actions, Attendance & User switcher */}
      <div className="flex w-full sm:w-auto items-center justify-end space-x-1.5 sm:space-x-2 sm:flex-nowrap">
        {/* CRM provides its own primary enquiry action. */}
        {!['crm', 'enquiry'].includes(activeTab) && canAccessScreen(currentUser, 'crm-enquiries') && (
          <button
            onClick={onOpenNewEnquiry}
            className="hidden items-center space-x-1.5 rounded-lg bg-[#1768ff] px-3 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-800/15 transition hover:bg-[#125ce0] md:inline-flex"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>New Enquiry</span>
          </button>
        )}

        {/* Punch Attendance (Punch In / Punch Out) */}
        {isClockedIn ? (
          <div className="flex items-center space-x-1">
            <span className="text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-1 rounded-xl hidden lg:inline-flex items-center space-x-1 font-mono">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>In: {userAttendance?.clockIn || 'Active session'}</span>
            </span>
            <button
              onClick={() => punchOutEmployee(currentUser.id)}
              className="inline-flex items-center space-x-1.5 text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition shadow-2xs"
              title="End session: compute daily hours & punch out"
              aria-label="Punch out and sign out"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-600" />
              <span className="hidden sm:inline">Punch Out</span>
            </button>
          </div>
        ) : userAttendance && isClockedOut ? (
          <div className="flex items-center space-x-1.5">
            <span className="inline-flex items-center space-x-1.5 text-xs font-medium px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-slate-700" title={`Daily total: ${Number(userAttendance.workHours || 0).toFixed(2)} hours`}>
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline text-[11px] font-mono">{Number(userAttendance.workHours || 0).toFixed(2)}h today</span>
            </span>
            <button
              type="button"
              onClick={handlePunchIn}
              className="inline-flex items-center space-x-1.5 text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition shadow-2xs"
              title="Start another attendance session for today"
            >
              <Clock className="w-4 h-4 text-amber-600" />
              <span className="hidden sm:inline">Punch In Again</span>
            </button>
          </div>
        ) : (
          <button
            onClick={handlePunchIn}
            className="inline-flex items-center space-x-1.5 text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition shadow-2xs"
            title="Perform attendance check-in with selfie and GPS"
          >
            <Clock className="w-4 h-4 text-amber-600" />
            <span className="hidden sm:inline">Punch In</span>
          </button>
        )}

        {/* Reset Demo Data */}
        <button
          onClick={() => {
            if (confirm('Reset all CRM data to default initial seed?')) {
              resetData();
            }
          }}
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-blue-50 hover:text-[#102b59]"
          title="Reset Seed Data"
          aria-label="Reset seed data"
        >
          <RefreshCw className="w-4 h-4" />
        </button>

        {/* Notification Bell Icon (Upcoming Tasks & AMC Expiries) */}
        <NotificationBell />

        {/* User Switcher */}
        <div className="relative">
          <button
            onClick={() => setShowUserDropdown(!showUserDropdown)}
            className="flex items-center space-x-2 rounded-xl border border-slate-200 p-1 transition hover:border-blue-200 hover:bg-blue-50/60"
            aria-label="Open user menu"
            aria-expanded={showUserDropdown}
          >
            <img
              src={currentUser.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
              alt={currentUser.name}
              className="w-7 h-7 rounded-full object-cover border border-slate-200"
            />
            <div className="text-left hidden xl:block">
              <div className="text-xs font-semibold text-slate-800 leading-tight">{currentUser.name}</div>
              <div className="text-[10px] font-bold uppercase text-[#1768ff]">{currentUser.role}</div>
            </div>
          </button>

          {showUserDropdown && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in duration-150">
              <div className="px-3 py-3 border-b border-slate-100 mb-1">
                <p className="text-[11px] text-slate-400 font-semibold uppercase">Signed in</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">{currentUser.name}</p>
                <p className="text-[10px] text-slate-500">{currentUser.username} · {currentUser.role}</p>
              </div>
              <button
                type="button"
                onClick={() => { setShowUserDropdown(false); setIsMyLeaveOpen(true); }}
                className="mb-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-orange-50 hover:text-orange-700"
              >
                <CalendarDays className="h-4 w-4" />
                <span>My Leave Requests</span>
              </button>
              <button
                onClick={() => {
                  setShowUserDropdown(false);
                  logout();
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 rounded-lg text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
      <MyLeaveRequestsModal isOpen={isMyLeaveOpen} onClose={() => setIsMyLeaveOpen(false)} />
    </header>
  );
};

