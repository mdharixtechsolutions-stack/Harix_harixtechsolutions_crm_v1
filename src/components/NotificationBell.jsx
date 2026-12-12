import React, { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Bell, 
  CheckSquare, 
  ShieldAlert, 
  X, 
  CheckCircle2, 
  ArrowRight
} from 'lucide-react';

const localDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Parse date-only API values in local calendar time. `new Date('YYYY-MM-DD')`
// treats the value as UTC and can shift the displayed day in India and other zones.
const calendarDayNumber = value => {
  const dateKey = String(value || '').slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) return null;
  return Math.floor(Date.UTC(Number(year), Number(month) - 1, Number(day)) / 86400000);
};

const formatReminderDate = value => {
  const dateKey = String(value || '').slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey || 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    .format(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
};

export const NotificationBell = () => {
  const { 
    tasks = [], 
    amcContracts = [], 
    navigateTo, 
    setActiveTab, 
    setActiveSubTab 
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const [filterType, setFilterType] = useState('ALL'); // 'ALL', 'TASKS', 'AMC'
  const [todayKey, setTodayKey] = useState(() => localDateKey());
  const [dismissedIds, setDismissedIds] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('hts_dismissed_alerts') || '[]');
      return Array.isArray(stored) ? stored : [];
    } catch {
      return [];
    }
  });

  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const [popoverPosition, setPopoverPosition] = useState(null);

  // Keep day-based reminders correct if the app stays open across midnight.
  useEffect(() => {
    const timer = window.setInterval(() => setTodayKey(localDateKey()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) {
      setPopoverPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const bounds = trigger.getBoundingClientRect();
      const width = Math.min(384, window.innerWidth - 16);
      const maxHeight = Math.max(160, Math.min(window.innerHeight * 0.85, window.innerHeight - 16));
      const left = Math.max(8, Math.min(bounds.right - width, window.innerWidth - width - 8));
      const top = Math.max(8, Math.min(bounds.bottom + 8, window.innerHeight - maxHeight - 8));
      setPopoverPosition({ left, top, width, maxHeight });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeAmc = Array.isArray(amcContracts) ? amcContracts : [];

  const todayDayNumber = useMemo(() => calendarDayNumber(todayKey), [todayKey]);

  // 1. Process Upcoming & Overdue Tasks
  const taskAlerts = useMemo(() => {
    const list = [];
    safeTasks.forEach(task => {
      const status = String(task.status || '').trim().toLowerCase();
      if (['completed', 'cancelled', 'canceled', 'closed'].includes(status)) return;

      const dateStr = String(task.dueDate || task.deadline || '').slice(0, 10);
      const taskDayNumber = calendarDayNumber(dateStr);
      if (taskDayNumber === null || todayDayNumber === null) return;
      const diffDays = taskDayNumber - todayDayNumber;

      // We alert if overdue, due today, or due in the next 10 days
      if (diffDays <= 10) {
        let urgency = 'medium';
        let label = '';

        if (diffDays < 0) {
          urgency = 'high';
          label = `Overdue by ${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? 'day' : 'days'}`;
        } else if (diffDays === 0) {
          urgency = 'high';
          label = 'Due Today!';
        } else if (diffDays === 1) {
          urgency = 'medium';
          label = 'Due Tomorrow';
        } else {
          urgency = 'low';
          label = `Due in ${diffDays} days`;
        }

        list.push({
          id: `task-${task.id}-${dateStr}`,
          originalId: task.id,
          type: 'TASK',
          title: task.title,
          clientName: task.clientName || task.companyName || 'General Project',
          assignedTo: task.assignedToName || 'Unassigned',
          dueDate: dateStr,
          diffDays,
          urgency,
          label,
          priority: task.priority || 'Medium',
          status: task.status
        });
      }
    });

    // Sort: most overdue first, then nearest due date
    return list.sort((a, b) => a.diffDays - b.diffDays);
  }, [safeTasks, todayDayNumber]);

  // 2. Process AMC Expiry Reminders
  const amcAlerts = useMemo(() => {
    const list = [];
    safeAmc.forEach(amc => {
      const status = String(amc.status || '').trim().toLowerCase();
      if (['cancelled', 'canceled', 'inactive', 'terminated'].includes(status)) return;
      const dateStr = String(amc.endDate || '').slice(0, 10);
      const expiryDayNumber = calendarDayNumber(dateStr);
      if (expiryDayNumber === null || todayDayNumber === null) return;
      const diffDays = expiryDayNumber - todayDayNumber;

      // Remind for contracts expiring within 60 days and recently expired
      // contracts that may need a renewal follow-up. Payment status is unrelated.
      if (diffDays >= -30 && diffDays <= 60) {
        let urgency = 'medium';
        let label = '';

        if (diffDays < 0) {
          urgency = 'high';
          label = `Expired (${Math.abs(diffDays)} days ago) - Renewal Due`;
        } else if (diffDays === 0) {
          urgency = 'high';
          label = 'Expires Today!';
        } else if (diffDays <= 15) {
          urgency = 'high';
          label = `Expires in ${diffDays} days`;
        } else {
          urgency = 'medium';
          label = `Expiring in ${diffDays} days`;
        }

        list.push({
          id: `amc-${amc.id || amc.contractNo}-${dateStr}`,
          originalId: amc.id,
          type: 'AMC',
          contractNo: amc.contractNo,
          companyName: amc.companyName,
          productName: amc.product || amc.productName || 'Software License',
          endDate: dateStr,
          amount: amc.contractAmount || amc.amcAmount || 0,
          dueAmount: amc.dueAmount || 0,
          diffDays,
          urgency,
          label,
          status: amc.status
        });
      }
    });

    return list.sort((a, b) => a.diffDays - b.diffDays);
  }, [safeAmc, todayDayNumber]);

  // Combine and filter out locally dismissed alerts
  const allAlerts = useMemo(() => {
    return [...taskAlerts, ...amcAlerts].filter(item => !dismissedIds.includes(item.id));
  }, [taskAlerts, amcAlerts, dismissedIds]);

  const visibleAlerts = useMemo(() => {
    if (filterType === 'TASKS') return allAlerts.filter(a => a.type === 'TASK');
    if (filterType === 'AMC') return allAlerts.filter(a => a.type === 'AMC');
    return allAlerts;
  }, [allAlerts, filterType]);

  const highUrgencyCount = allAlerts.filter(a => a.urgency === 'high').length;

  const handleDismiss = (e, id) => {
    e.stopPropagation();
    const updated = [...dismissedIds, id];
    setDismissedIds(updated);
    try {
      localStorage.setItem('hts_dismissed_alerts', JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearAll = () => {
    const allIds = [...taskAlerts.map(t => t.id), ...amcAlerts.map(a => a.id)];
    setDismissedIds(allIds);
    try {
      localStorage.setItem('hts_dismissed_alerts', JSON.stringify(allIds));
    } catch (err) {
      console.error(err);
    }
  };

  const handleNavigateTask = (task) => {
    setIsOpen(false);
    if (navigateTo) {
      navigateTo('task-entry', '');
    } else {
      setActiveTab('task-entry');
      setActiveSubTab('');
    }
  };

  const handleNavigateAMC = (amc) => {
    setIsOpen(false);
    if (navigateTo) {
      navigateTo('amc', 'amc-expiring');
    } else {
      setActiveTab('amc');
      setActiveSubTab('amc-expiring');
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        ref={triggerRef}
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-xl border transition flex items-center justify-center ${
          isOpen
            ? 'bg-blue-50 border-blue-300 text-blue-700 shadow-sm'
            : 'border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
        }`}
        title="Reminders & Notifications (Tasks & AMC Expiries)"
        aria-label="View notifications"
      >
        <Bell className="w-4 h-4" />

        {/* Counter Badge */}
        {allAlerts.length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-600 text-white font-bold text-[9px] shadow-sm animate-pulse">
            {allAlerts.length > 9 ? '9+' : allAlerts.length}
          </span>
        )}
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div
          style={popoverPosition ? { left: popoverPosition.left, top: popoverPosition.top, width: popoverPosition.width, maxHeight: popoverPosition.maxHeight } : undefined}
          className="fixed z-[60] w-[calc(100vw-1rem)] max-w-[24rem] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in duration-150 flex flex-col"
        >
          {/* Popover Header */}
          <div className="bg-[#1768b8] border-b-2 border-[#f59e0b] text-white p-3 sm:p-4 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center space-x-2 sm:space-x-2.5">
              <div className="p-1.5 bg-white/10 rounded-lg border border-white/20 shrink-0">
                <Bell className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <h3 className="font-bold text-xs sm:text-sm whitespace-nowrap">Reminders & Alerts</h3>
                  {allAlerts.length > 0 && (
                  <span className="bg-[#f97316] text-white font-bold text-[10px] px-1.5 py-0.2 rounded-full">
                      {allAlerts.length}
                    </span>
                  )}
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-300 leading-snug">
                  Tasks: overdue + 10 days · AMC expiry: next 60 days
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {allAlerts.length > 0 && (
                <button
                  onClick={handleClearAll}
                  className="px-1 text-[10px] sm:text-[11px] text-blue-300 hover:text-white underline font-semibold transition"
                >
                  Clear all
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close reminders and alerts"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="bg-slate-50 border-b border-slate-200 px-2 sm:px-3 py-2 flex items-center justify-between gap-1 text-xs">
            <div className="flex min-w-0 items-center space-x-0.5 sm:space-x-1">
              <button
                onClick={() => setFilterType('ALL')}
                className={`px-2 sm:px-2.5 py-1 rounded-lg font-bold text-[10px] sm:text-[11px] whitespace-nowrap transition ${
                  filterType === 'ALL'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                All ({allAlerts.length})
              </button>
              <button
                onClick={() => setFilterType('TASKS')}
                className={`px-2 sm:px-2.5 py-1 rounded-lg font-bold text-[10px] sm:text-[11px] whitespace-nowrap transition ${
                  filterType === 'TASKS'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Tasks ({taskAlerts.filter(t => !dismissedIds.includes(t.id)).length})
              </button>
              <button
                onClick={() => setFilterType('AMC')}
                className={`px-2 sm:px-2.5 py-1 rounded-lg font-bold text-[10px] sm:text-[11px] whitespace-nowrap transition ${
                  filterType === 'AMC'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                AMC ({amcAlerts.filter(a => !dismissedIds.includes(a.id)).length})
              </button>
            </div>

            {highUrgencyCount > 0 && (
              <span className="shrink-0 text-[9px] sm:text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 sm:px-2 py-0.5 rounded-full border border-rose-200">
                {highUrgencyCount} Urgent
              </span>
            )}
          </div>

          {/* Alerts List */}
          <div className="overflow-y-auto divide-y divide-slate-100 p-1 flex-1">
            {visibleAlerts.length > 0 ? (
              visibleAlerts.map(alert => {
                const isTask = alert.type === 'TASK';
                const isHigh = alert.urgency === 'high';

                return (
                  <div
                    key={alert.id}
                    onClick={() => isTask ? handleNavigateTask(alert) : handleNavigateAMC(alert)}
                    className="p-2.5 sm:p-3 hover:bg-slate-50 rounded-xl transition cursor-pointer group relative flex items-start space-x-2.5 sm:space-x-3"
                  >
                    {/* Urgency Icon */}
                    <div className={`p-2 rounded-xl flex-shrink-0 mt-0.5 ${
                      isHigh
                        ? 'bg-rose-50 text-rose-600 border border-rose-200'
                        : isTask
                        ? 'bg-indigo-50 text-indigo-600 border border-indigo-200'
                        : 'bg-amber-50 text-amber-600 border border-amber-200'
                    }`}>
                      {isTask ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <ShieldAlert className="w-4 h-4" />
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 pr-4">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 pr-2">
                        <span className={`max-w-full text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-md uppercase break-words ${
                          isHigh ? 'bg-rose-100 text-rose-800' :
                          isTask ? 'bg-indigo-100 text-indigo-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {alert.label}
                        </span>
                        <span className="text-[9px] sm:text-[10px] text-slate-400 font-mono">
                          {formatReminderDate(isTask ? alert.dueDate : alert.endDate)}
                        </span>
                      </div>

                      <h4 className="font-bold text-xs text-slate-900 mt-1 line-clamp-1 group-hover:text-blue-600 transition">
                        {isTask ? alert.title : alert.companyName}
                      </h4>

                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {isTask ? (
                          <>Client: <strong className="text-slate-700">{alert.clientName}</strong> • {alert.assignedTo}</>
                        ) : (
                          <>Contract: <strong className="font-mono text-slate-700">{alert.contractNo}</strong> • {alert.productName}</>
                        )}
                      </p>

                      {/* Footer tags */}
                      <div className="flex items-center space-x-2 mt-1.5 text-[10px]">
                        {isTask ? (
                          <span className={`font-semibold ${
                            alert.priority === 'High' || alert.priority === 'Urgent' ? 'text-rose-600' : 'text-slate-500'
                          }`}>
                            Priority: {alert.priority}
                          </span>
                        ) : (
                          <span className="font-semibold text-emerald-700">
                            Renewal: ₹{Number(alert.amount || 0).toLocaleString('en-IN')}
                          </span>
                        )}
                        <span className="text-slate-300">•</span>
                        <span className="text-blue-600 font-semibold group-hover:underline flex items-center space-x-0.5">
                          <span>{isTask ? 'Open Task' : 'Open AMC'}</span>
                          <ArrowRight className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    </div>

                    {/* Dismiss Button */}
                    <button
                      onClick={(e) => handleDismiss(e, alert.id)}
                      className="text-slate-300 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 transition absolute top-2 right-2"
                      title="Dismiss alert"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center space-y-2">
                <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-xs text-slate-800">All Caught Up!</h4>
                <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                  No overdue tasks or upcoming AMC expiries in the reminder window.
                </p>
              </div>
            )}
          </div>

          {/* Quick Nav Footer */}
          <div className="bg-slate-50 p-2 border-t border-slate-200 grid grid-cols-2 gap-2 text-[10px] sm:text-xs">
            <button
              onClick={() => {
                setIsOpen(false);
                if (navigateTo) navigateTo('task-entry', '');
                else { setActiveTab('task-entry'); setActiveSubTab(''); }
              }}
              className="min-w-0 justify-center text-indigo-600 hover:text-indigo-800 font-bold flex items-center space-x-1"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span className="text-center">Tasks ({taskAlerts.filter(task => !dismissedIds.includes(task.id)).length})</span>
            </button>

            <button
              onClick={() => {
                setIsOpen(false);
                if (navigateTo) navigateTo('amc', 'amc-expiring');
                else { setActiveTab('amc'); setActiveSubTab('amc-expiring'); }
              }}
              className="min-w-0 justify-center text-amber-700 hover:text-amber-900 font-bold flex items-center space-x-1"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className="text-center">AMC Expiry ({amcAlerts.filter(amc => !dismissedIds.includes(amc.id)).length})</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
