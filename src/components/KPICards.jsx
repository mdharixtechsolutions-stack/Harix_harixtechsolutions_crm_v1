import React from 'react';
import { Inbox, PieChart, Users, Clock, CalendarCheck, AlertCircle, Banknote, Building, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { canAccessScreen } from '../utils/accessControl';
import pendingImage from '../../assets/Dashboard/d_1.webp';
import cashImage from '../../assets/Dashboard/d_2.webp';
import leadImage from '../../assets/Dashboard/d_3.webp';
import tasksImage from '../../assets/Dashboard/d_4.webp';
import pipelineImage from '../../assets/Dashboard/d_5.webp';
import remindersImage from '../../assets/Dashboard/d_6.webp';
import bankImage from '../../assets/Dashboard/d_7.webp';
import clientsImage from '../../assets/Dashboard/d_8.webp';

/**
 * Harix Tech Solutions CRM - 8 Core Operational KPI Summary Cards
 * SNS Auto Enterprise Vibrant Multi-Color Gradient Theme
 * 4-Column Responsive Layout with High Contrast White Typography
 */
export const KPICards = ({ 
  todayEnquiries, 
  totalEnquiries, 
  totalClients, 
  convertedClients,
  todayReminders, 
  todayTasks, 
  pendingTasks, 
  cashInHand, 
  bankBalance,
  onCardClick 
}) => {
  const { 
    enquiries = [], 
    customers = [], 
    tasks = [], 
    ledgers = [], 
    followUps = [], 
    navigateTo,
    currentUser
  } = useApp();

  const safeEnquiries = Array.isArray(enquiries) ? enquiries : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeLedgers = Array.isArray(ledgers) ? ledgers : [];
  const safeFollowUps = Array.isArray(followUps) ? followUps : [];

  const todayStr = new Date().toISOString().split('T')[0];

  // Defensive fallback computations with zero undefined/NaN
  const valTodayEnquiries = todayEnquiries !== undefined 
    ? Number(todayEnquiries) || 0
    : safeEnquiries.filter(e => e?.date === todayStr || (e?.createdAt && String(e?.createdAt).startsWith(todayStr))).length;

  const valTotalEnquiries = totalEnquiries !== undefined 
    ? Number(totalEnquiries) || 0
    : safeEnquiries.length;

  const valTotalClients = totalClients !== undefined 
    ? Number(totalClients) || 0
    : safeCustomers.length;

  const valTodayReminders = todayReminders !== undefined 
    ? Number(todayReminders) || 0
    : safeFollowUps.filter(f => f?.date === todayStr || f?.status === 'Pending').length;

  const valTodayTasks = todayTasks !== undefined 
    ? Number(todayTasks) || 0
    : safeTasks.filter(t => t?.deadline === todayStr || t?.dueDate === todayStr || t?.status === 'Open').length;

  const valPendingTasks = pendingTasks !== undefined 
    ? Number(pendingTasks) || 0
    : safeTasks.filter(t => t?.status !== 'Completed').length;

  const cashLedger = safeLedgers.find(l => 
    (l?.group === 'Cash-in-hand' || l?.name?.toLowerCase().includes('cash'))
  );
  const valCashInHand = cashInHand !== undefined 
    ? Number(cashInHand) || 0
    : cashLedger?.currentBalance || 0;

  const bankLedgers = safeLedgers.filter(l => l?.group === 'Bank Accounts');
  const valBankBalance = bankBalance !== undefined 
    ? Number(bankBalance) || 0
    : bankLedgers.reduce((sum, l) => sum + (Number(l?.currentBalance) || 0), 0);

  const handleNav = (target, subTab = '') => {
    if (onCardClick) {
      onCardClick(target, subTab);
    } else if (navigateTo) {
      navigateTo(target, subTab);
    }
  };

  const cards = [
    // 1. Today's Enquiry: Cobalt Blue / Indigo
    {
      id: 'today-enquiry',
      permission: 'crm-enquiries',
      title: "Today's Enquiry",
      value: (valTodayEnquiries || 0).toLocaleString('en-IN'),
      badgeText: 'Leads Inbound',
      footerLabel: "Today's Inflow",
      footerValue: 'New Inquiries Today',
      icon: Inbox,
      image: leadImage,
      tone: 'blue',
      action: () => handleNav('crm', 'enquiry-view')
    },

    // 2. Total Enquiries: Indigo / Purple
    {
      id: 'total-enquiry',
      permission: 'crm-enquiries',
      title: 'Total Enquiries',
      value: (valTotalEnquiries || 0).toLocaleString('en-IN'),
      badgeText: 'Pipeline Registry',
      footerLabel: 'Lifetime Leads',
      footerValue: 'Active Leads Database',
      icon: PieChart,
      image: pipelineImage,
      tone: 'blue',
      action: () => handleNav('crm', 'enquiry-view')
    },

    // 3. Total Clients: Emerald / Teal
    {
      id: 'total-clients',
      permission: 'client-active',
      title: 'Total Clients',
      value: (valTotalClients || 0).toLocaleString('en-IN'),
      badgeText: 'Active Accounts',
      footerLabel: 'Converted Clients',
      footerValue: 'Converted from CRM',
      icon: Users,
      image: clientsImage,
      tone: 'blue',
      action: () => handleNav('client', '')
    },

    // 4. Today's Reminders / Follow-ups: Amber / Orange
    {
      id: 'today-reminders',
      permission: 'crm-interactions',
      title: "Today's Reminders",
      value: (valTodayReminders || 0).toLocaleString('en-IN'),
      badgeText: 'Follow-ups Due',
      footerLabel: 'Calls Scheduled',
      footerValue: 'Scheduled for Today',
      icon: Clock,
      image: remindersImage,
      tone: 'orange',
      action: () => handleNav('crm', 'enquiry-view')
    },

    // 5. Today's Tasks: Cyan / Blue
    {
      id: 'today-tasks',
      permission: 'tasks-directory',
      title: "Today's Tasks",
      value: (valTodayTasks || 0).toLocaleString('en-IN'),
      badgeText: 'Scheduled Sprint',
      footerLabel: 'Work Orders',
      footerValue: 'Technical Work Orders',
      icon: CalendarCheck,
      image: tasksImage,
      tone: 'blue',
      action: () => handleNav('task-entry', '')
    },

    // 6. Pending Tasks: Crimson / Rose / Red
    {
      id: 'pending-tasks',
      permission: 'pending-tasks',
      title: 'Pending Tasks',
      value: (valPendingTasks || 0).toLocaleString('en-IN'),
      badgeText: 'Action Required',
      footerLabel: 'Delayed / In-Progress',
      footerValue: 'Urgent Backlog',
      icon: AlertCircle,
      image: pendingImage,
      tone: 'orange',
      action: () => handleNav('pending', 'pending-tasks')
    },

    // 7. Cash in Hand: Teal / Emerald
    {
      id: 'cash-in-hand',
      permission: 'accounts-ledgers',
      title: 'Cash in Hand',
      value: `₹${(valCashInHand || 0).toLocaleString('en-IN')}`,
      badgeText: 'Petty Cash',
      footerLabel: 'Register Balance',
      footerValue: 'Petty Cash Hub',
      icon: Banknote,
      image: cashImage,
      tone: 'blue',
      action: () => handleNav('accounts', 'accounts-ledgers')
    },

    // 8. Bank Balance: Violet / Purple
    {
      id: 'bank-balance',
      permission: 'accounts-ledgers',
      title: 'Bank Balance',
      value: `₹${(valBankBalance || 0).toLocaleString('en-IN')}`,
      badgeText: 'HDFC Bank',
      footerLabel: 'Reconciled Current A/C',
      footerValue: 'Active Sync',
      icon: Building,
      image: bankImage,
      tone: 'blue',
      action: () => handleNav('accounts', 'accounts-ledgers')
    }
  ];

  return (
    <div className="w-full">
      {/* 4-Column Responsive Grid Layout */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5 p-1 sm:p-2">
        {cards.filter(card => canAccessScreen(currentUser, card.permission)).map((card) => {
          const IconComp = card.icon;
          const isOrange = card.tone === 'orange';
          return (
            <button
              key={card.id}
              onClick={card.action}
              type="button"
              className={`group relative isolate flex min-h-[162px] w-full flex-col justify-between overflow-hidden rounded-[22px] border bg-gradient-to-br from-white via-white to-sky-50/80 p-4 text-left shadow-[0_8px_20px_rgba(37,99,235,0.10)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(37,99,235,0.17)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 sm:min-h-[174px] sm:rounded-[24px] sm:p-5 ${isOrange ? 'border-orange-100 from-white to-orange-50/80 shadow-[0_8px_20px_rgba(249,115,22,0.10)]' : 'border-blue-100'}`}
            >
              <span className={`absolute right-4 top-4 z-20 rounded-full border px-3.5 py-1.5 text-xs font-semibold tracking-tight ${isOrange ? 'border-orange-200 bg-orange-50/90 text-orange-600' : 'border-blue-200 bg-blue-50/90 text-blue-700'}`}>
                {card.badgeText}
              </span>

              <div className="pointer-events-none absolute right-3 top-1/2 z-0 flex h-20 w-20 -translate-y-1/2 items-center justify-center sm:right-5 sm:h-24 sm:w-24">
                <img src={card.image} alt="" aria-hidden="true" className="max-h-full max-w-full object-contain drop-shadow-[0_8px_10px_rgba(37,99,235,0.22)] transition-transform duration-300 group-hover:scale-105" />
              </div>

              <div className="relative z-10 mt-12 min-w-0 max-w-[62%] overflow-hidden min-[480px]:max-w-[60%]">
                <div className="truncate text-sm font-bold tracking-tight text-[#102c67]">{card.title}</div>
                <div className={`mt-1 whitespace-nowrap font-extrabold leading-none tracking-tight text-[#123777] ${card.id === 'cash-in-hand' || card.id === 'bank-balance' ? 'text-[clamp(1rem,1.55vw,1.45rem)]' : card.value.length > 11 ? 'text-[clamp(1.05rem,1.65vw,1.65rem)]' : 'text-[clamp(1.7rem,2.25vw,2.35rem)]'}`}>
                  {card.value}
                </div>
              </div>

              <div className={`relative z-10 mt-3 flex min-h-8 items-end justify-between gap-2 pt-2 text-sm ${isOrange ? 'text-[#a6420b]' : 'text-blue-700'}`}>
                <span className={`relative min-w-0 flex-1 truncate pt-2 font-medium before:absolute before:left-0 before:right-0 before:top-0 before:border-t ${isOrange ? 'before:border-orange-200/80' : 'before:border-blue-200/80'}`}>
                  {card.footerLabel}
                </span>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-white shadow-sm transition group-hover:translate-x-0.5 ${isOrange ? 'border-orange-200 text-orange-600' : 'border-blue-200 text-blue-600'}`}>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default KPICards;
