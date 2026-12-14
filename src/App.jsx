import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { AppProvider, useApp } from './context/AppContext';
import { generateInvoicePDF } from './utils/invoiceGenerator';
import { generateReceiptPDF } from './utils/pdfGenerator';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { ReceiptModal } from './components/Search/ReceiptModal';

// Main Module Views
import { Dashboard } from './components/Dashboard';
import { MasterView } from './components/MasterView';
import { SearchEnquiryView } from './components/Search/SearchEnquiryView';
import { SearchCustomerView } from './components/Search/SearchCustomerView';
import { EnquiryView } from './components/Enquiry/EnquiryView';
import { ClientView } from './components/Client/ClientView';
import { TasksView } from './components/Tasks/TasksView';
import { PendingListView } from './components/PendingList/PendingListView';
import { AMCView } from './components/AMC/AMCView';
import { HRMSView } from './components/HRMS/HRMSView';
import { ReportsView } from './components/Reports/ReportsView';
import { GSTReportsView } from './components/Reports/GSTReportsView';
import { AccountsView } from './components/Accounts/AccountsView';
import { Settings } from './components/Settings';
import { ProjectManagementDashboard } from './components/ProjectManagement/ProjectManagementDashboard';
import { SalesView } from './components/Sales/SalesView';
import { FollowUpsView } from './components/FollowUps/FollowUpsView';

// Modals
import { NewEnquiryModal } from './components/Enquiry/NewEnquiryModal';
import { EditEnquiryModal } from './components/Enquiry/EditEnquiryModal';
import { EnquiryDetailModal } from './components/Enquiry/EnquiryDetailModal';
import { ToastNotification } from './components/ToastNotification';
import { LoginView } from './components/Auth/LoginView';
import { AttendancePunchModal } from './components/AttendancePunchModal';
import { ConversionModal } from './components/Enquiry/ConversionModal';
import { ChevronRight } from 'lucide-react';
import { canAccessScreen } from './utils/accessControl';

const AppContent = () => {
  const { 
    currentUser,
    hasCheckedInToday,
    hasAttendanceToday,
    isDailyPunchStatusReady,
    activeTab, 
    activeSubTab,
    navigateTo, 
    convertEnquiryToClient,
    productMasters = [],
    settings = {},
    showToast
  } = useApp();

  // Navigation & Layout State
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);

  // Global Action Modals State
  const [isNewEnquiryModalOpen, setIsNewEnquiryModalOpen] = useState(false);
  const [isPunchModalOpen, setIsPunchModalOpen] = useState(false);
  const [selectedEnquiryForView, setSelectedEnquiryForView] = useState(null);
  const [selectedEnquiryForEdit, setSelectedEnquiryForEdit] = useState(null);
  const [selectedCustomerForReceipt, setSelectedCustomerForReceipt] = useState(null);
  const [selectedEnquiryForConversion, setSelectedEnquiryForConversion] = useState(null);

  // If not logged in, render the modern Enterprise LoginView
  if (!currentUser) {
    return <LoginView onLoginSuccess={() => {}} />;
  }

  const handleEnquiryQuote = (enquiry) => {
    navigateTo('sales');
  };

  const handleMakeClient = (enquiry) => {
    if (!enquiry) return;
    setSelectedEnquiryForConversion(enquiry);
  };

  const handleConfirmConversion = async (commercialDetails) => {
    let result;
    try {
      result = await convertEnquiryToClient(selectedEnquiryForConversion, commercialDetails);
    } catch (error) {
      showToast({ title: 'Client conversion failed', message: error?.message || 'Could not save the client and AMC details.', type: 'error' });
      return;
    }
    if (!result) return;

    setSelectedEnquiryForConversion(null);
    if (result.invoice) {
      try {
        generateInvoicePDF({
          ...result.invoice,
          paymentMode: commercialDetails.paymentMode,
          paymentReference: commercialDetails.paymentReference,
          paymentTerms: result.invoice.paymentTerms
        }, settings);
      } catch (error) {
        console.error('Invoice generation failed:', error);
        showToast({ title: 'Client converted', message: 'The invoice was saved, but its PDF could not be generated.', type: 'warning' });
      }
    }
    if (result.receipt) {
      try {
        generateReceiptPDF(result.receipt, settings);
      } catch (error) {
        console.error('Advance receipt generation failed:', error);
        showToast({ title: 'Advance saved', message: 'The payment was recorded, but its receipt PDF could not be generated.', type: 'warning' });
      }
    }
    confetti({ particleCount: 140, spread: 78, origin: { y: 0.65 } });
    navigateTo('client', 'client-active');
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#f8fafc] text-slate-800 antialiased font-sans selection:bg-blue-600 selection:text-white overflow-hidden">
      {/* Top Header */}
      <Header 
        onOpenNewEnquiry={() => setIsNewEnquiryModalOpen(true)}
        onOpenNewTask={() => navigateTo('tasks')}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onToggleMobileSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
        onOpenPunchModal={() => setIsPunchModalOpen(true)}
      />

      {/* Main Layout Container with Full Vertical & Horizontal Scrolling Support */}
      <div className="flex-1 flex overflow-hidden min-h-0 min-w-0">
        {/* Sidebar Navigation */}
        <Sidebar 
          isMobileOpen={isMobileSidebarOpen}
          isDesktopOpen={isDesktopSidebarOpen}
          onToggleDesktop={() => setIsDesktopSidebarOpen(open => !open)}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Dynamic View Area - smooth scrolling, compact fluid edge-to-edge layout */}
        <main className="relative flex-1 overflow-y-auto overflow-x-auto min-h-0 min-w-0 px-3 sm:px-4 lg:px-5 pt-2 pb-3 transition-[padding] duration-300 ease-out">
          {!isDesktopSidebarOpen && (
            <button
              type="button"
              onClick={() => setIsDesktopSidebarOpen(true)}
              aria-label="Expand sidebar"
              aria-expanded="false"
              className="hidden lg:flex absolute top-3 left-1 z-[60] h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-[#0a2552] transition-all duration-300 hover:border-[#1768bc] hover:text-[#1768bc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f39a0d]"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
          <div key={`${activeTab}:${activeSubTab || ''}`} className="app-screen-transition">
          {/* 1. Dashboard */}
          {activeTab === 'dashboard' && canAccessScreen(currentUser, 'dashboard') && (
            <Dashboard 
              onOpenNewEnquiry={() => setIsNewEnquiryModalOpen(true)} 
              onOpenNewTask={() => navigateTo('task-entry')} 
            />
          )}

          {/* 2. Master (Software Type / Product Category configuration) */}
          {(activeTab === 'master' || activeTab === 'masters') && <MasterView />}

          {/* Dedicated Search Module Views */}
          {(activeTab === 'search-enquiry' || activeTab === 'search-enquiries') && <SearchEnquiryView onMakeClient={handleMakeClient} />}
          {(activeTab === 'search-customer' || activeTab === 'search-customers' || activeTab === 'search-customer-360') && <SearchCustomerView />}

          {/* 3. CRM (Enquiry Entry, Lead Management & Pipeline) */}
          {(activeTab === 'crm' || activeTab === 'enquiry') && <EnquiryView onMakeClient={handleMakeClient} />}

          {/* 4. Client (Active clients, profiles, and outstanding dues) */}
          {(activeTab === 'client' || activeTab === 'clients') && <ClientView />}

          {/* 5. Task Entry (Technical tasks, developer logs, assignment, and status updates) */}
          {(activeTab === 'task-entry' || activeTab === 'tasks') && <TasksView />}

          {/* Project Management Dashboard (Active projects, milestones & completion percentage) */}
          {(activeTab === 'projects' || activeTab === 'project-management') && <ProjectManagementDashboard />}

          {/* 6. Pending List (Actionable pending items, overdue tasks, filters, and exports) */}
          {(activeTab === 'pending' || activeTab === 'pending-list') && <PendingListView />}

          {/* 7. AMC List (AMC contracts, expiry tracking, renewals, date filter, and export) */}
          {(activeTab === 'amc' || activeTab === 'amc-list') && <AMCView />}

          {/* 8. HRMS (Employee profiles, attendance, role-based access, and login controls) */}
          {activeTab === 'hrms' && <HRMSView />}

          {/* 9. Reports (Executive summary, financial summaries, and data exports) */}
          {activeTab === 'reports' && activeSubTab === 'reports-gst' ? <GSTReportsView /> : activeTab === 'reports' && <ReportsView />}

          {/* 10. Accounts (Cash/Bank ledgers, vouchers, balance sheet, and receivables) */}
          {activeTab === 'accounts' && <AccountsView />}

          {/* 11. Settings (Full desktop-width configuration for company profile, branding, GSTIN, and bank details) */}
          {activeTab === 'settings' && <Settings />}

          {/* Optional Legacy Views Fallback */}
          {activeTab === 'sales' && <SalesView />}
          {activeTab === 'followups' && <FollowUpsView />}
          </div>
        </main>
      </div>

      {/* Global Shared Modals */}
      <NewEnquiryModal 
        isOpen={isNewEnquiryModalOpen}
        onClose={() => setIsNewEnquiryModalOpen(false)}
        onMakeClient={handleMakeClient}
      />

      <EditEnquiryModal 
        isOpen={!!selectedEnquiryForEdit}
        onClose={() => setSelectedEnquiryForEdit(null)}
        enquiry={selectedEnquiryForEdit}
        onMakeClient={handleMakeClient}
      />

      <EnquiryDetailModal 
        isOpen={!!selectedEnquiryForView}
        onClose={() => setSelectedEnquiryForView(null)}
        enquiry={selectedEnquiryForView}
        onMakeClient={handleMakeClient}
        onQuote={handleEnquiryQuote}
      />

      <ReceiptModal 
        isOpen={!!selectedCustomerForReceipt}
        onClose={() => setSelectedCustomerForReceipt(null)}
        customer={selectedCustomerForReceipt}
      />

      <ConversionModal
        isOpen={!!selectedEnquiryForConversion}
        enquiry={selectedEnquiryForConversion}
        productMasters={productMasters}
        settings={settings}
        onClose={() => setSelectedEnquiryForConversion(null)}
        onConfirm={handleConfirmConversion}
      />

      {/* Mandatory Daily Geo-Selfie Check-In Modal (Intercepts before Dashboard until checked in) */}
      {isDailyPunchStatusReady && !hasAttendanceToday && !hasCheckedInToday && (
        <AttendancePunchModal 
          isOpen={true}
          isMandatory={true}
          onPunchSuccess={() => {}}
        />
      )}

      {/* Manual Attendance Punch Modal Trigger */}
      {isPunchModalOpen && (
        <AttendancePunchModal 
          isOpen={true}
          isMandatory={false}
          onClose={() => setIsPunchModalOpen(false)}
          onPunchSuccess={() => setIsPunchModalOpen(false)}
        />
      )}

      {/* Global Toast Notification */}
      <ToastNotification />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
