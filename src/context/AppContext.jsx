import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { apiClient } from '../services/api';
import { authService } from '../services/authService';
import { ACCESS_SCREENS, canAccessRoute, canAccessScreen, defaultRouteForModule, defaultScreensForRole } from '../utils/accessControl';
import { getCustomerBalance } from '../utils/customerBalance';
import {
  initialCompanySettings,
  initialLedgers,
  initialVouchers,
  initialQuotations,
  initialInvoices,
  initialAttendanceRecords,
  initialFollowUps,
  leadSourcesList,
  industriesList,
  departmentsList,
  ledgerGroups
} from '../data/initialData';

const AppContext = createContext();
const generateCustomerId = (customers = []) => {
  const existingIds = new Set(customers.map(customer => String(customer.customerId || '').toLowerCase()));
  let customerId;
  do {
    const uniquePart = globalThis.crypto?.randomUUID?.().replace(/-/g, '').slice(0, 8).toUpperCase()
      || Math.random().toString(36).slice(2, 10).toUpperCase();
    customerId = `CLI-${Date.now()}-${uniquePart}`;
  } while (existingIds.has(customerId.toLowerCase()));
  return customerId;
};
const OFFICIAL_COMPANY_ADDRESS = 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045';
const getLocalDateString = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = type => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};
const normalizeCompanySettings = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const sanitized = { ...value };
  Object.keys(sanitized).filter(key => /token|verify|secret|password/i.test(key)).forEach(key => delete sanitized[key]);
  return /plot\s*42[, ]+cyber\s+tower/i.test(sanitized.address || '')
    ? { ...sanitized, address: OFFICIAL_COMPANY_ADDRESS }
    : sanitized;
};

export const AppProvider = ({ children }) => {
  // Navigation & Sub-navigation State
  const [activeTab, setActiveTab] = useState('dashboard');
  const [activeSubTab, setActiveSubTab] = useState('');

  const safeParseArray = (key, fallback) => {
    try {
      const saved = localStorage.getItem(key);
      if (!saved) return fallback;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  };

  const safeParseObject = (key, fallback) => {
    try {
      const saved = localStorage.getItem(key);
      if (!saved) return fallback;
      const parsed = JSON.parse(saved);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  };

  const persistLocalValue = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      // Attendance may contain camera data; keep the useful records while
      // leaving large image payloads out of the browser's limited storage.
      if (key === 'hts_attendance' && error?.name === 'QuotaExceededError') {
        const compactAttendance = value.map(({ selfie, selfieUrl, selfie_url, photo, image, ...record }) => record);
        try {
          localStorage.setItem(key, JSON.stringify(compactAttendance));
          return true;
        } catch { /* Storage is still full; keep the app running. */ }
      }
      console.warn(`[Storage] Could not persist ${key}:`, error?.message || error);
      return false;
    }
  };

  // Current logged in user (simulation)
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentStoredUser());
  const [dailyPunchStatus, setDailyPunchStatus] = useState(null);
  const [todayStr, setTodayStr] = useState(() => getLocalDateString());

  useEffect(() => {
    if (!currentUser || canAccessRoute(currentUser, activeTab, activeSubTab)) return;
    const firstAllowedScreen = ACCESS_SCREENS.find(screen => canAccessScreen(currentUser, screen.id));
    const nextTab = firstAllowedScreen?.id === 'tasks' ? 'task-entry' : (firstAllowedScreen?.id || 'dashboard');
    const nextSubTab = defaultRouteForModule(currentUser, nextTab);
    if (activeTab !== nextTab || activeSubTab !== nextSubTab) {
      setActiveTab(nextTab);
      setActiveSubTab(nextSubTab);
    }
  }, [currentUser, activeTab, activeSubTab]);

  useEffect(() => {
    const timer = setInterval(() => setTodayStr(getLocalDateString()), 30 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!currentUser?.id || (dailyPunchStatus?.userId === String(currentUser.id) && dailyPunchStatus.date === todayStr)) return undefined;
    let active = true;
    authService.checkDailyPunchStatus(currentUser.id, todayStr).then(result => {
      if (!active) return;
      setDailyPunchStatus({
        userId: String(currentUser.id),
        date: todayStr,
        hasAttendance: Boolean(result?.hasAttendanceToday ?? result?.hasPunched),
        hasActivePunch: Boolean(result?.hasActivePunch ?? result?.hasPunched)
      });
    });
    return () => { active = false; };
  }, [currentUser?.id, todayStr, dailyPunchStatus?.userId, dailyPunchStatus?.date]);

  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    apiClient.get('/auth/session').then(result => {
      if (!active) return;
      if (result?.success && result.user) {
        authService.setStoredToken(result.token);
        setCurrentUser(result.user);
        authService.setStoredUser(result.user);
        setDailyPunchStatus({
          userId: String(result.user.id),
          date: getLocalDateString(),
          hasAttendance: Boolean(result.hasAttendanceToday ?? result.hasPunchedToday),
          hasActivePunch: Boolean(result.hasActivePunch ?? result.hasPunchedToday)
        });
      } else {
        authService.setStoredUser(null);
        setCurrentUser(null);
        setDailyPunchStatus(null);
      }
    });
    return () => { active = false; };
  }, []);

  // Settings
  const [settings, setSettings] = useState(() => normalizeCompanySettings(safeParseObject('hts_settings', initialCompanySettings)));

  // Enquiries
  const [enquiries, setEnquiries] = useState(() => safeParseArray('hts_enquiries', []));

  // MySQL is the source of truth when the API is available; localStorage remains the offline fallback.
  useEffect(() => {
    let active = true;
    if (!currentUser || !canAccessScreen(currentUser, 'crm')) return () => { active = false; };
    apiClient.get('/enquiries').then((result) => {
      if (!active || !result?.success || !Array.isArray(result.data)) return;
      if (result.data.length) {
        setEnquiries(result.data);
        return;
      }

      // MySQL is authoritative. Never recreate deleted database rows from browser cache.
      setEnquiries(result.data);
    });
    return () => { active = false; };
  }, [currentUser?.id]);

  // Customers
  const [customers, setCustomers] = useState(() => safeParseArray('hts_customers', []));

  // Ledgers
  const [ledgers, setLedgers] = useState(() => safeParseArray('hts_ledgers', initialLedgers));

  // Vouchers
  const [vouchers, setVouchers] = useState(() => {
    const list = safeParseArray('hts_vouchers', initialVouchers);
    return list.map(v => ({
      ...v,
      debitAmount: typeof v.debitAmount === 'number' ? v.debitAmount : (v.voucherType === 'Receipt' ? (v.amount || 0) : (v.voucherType === 'Journal' ? (v.amount || 0) : 0)),
      creditAmount: typeof v.creditAmount === 'number' ? v.creditAmount : (v.voucherType === 'Payment' ? (v.amount || 0) : (v.voucherType === 'Journal' ? (v.amount || 0) : 0)),
      partyName: v.partyName || (v.voucherType === 'Receipt' ? v.creditLedgerName : v.debitLedgerName) || 'General Account',
      ledgerName: v.ledgerName || (v.voucherType === 'Receipt' ? v.debitLedgerName : v.creditLedgerName) || 'Ledger Account'
    }));
  });

  // Employees
  const [employees, setEmployees] = useState([]);

  useEffect(() => {
    if (!currentUser || !canAccessScreen(currentUser, 'hrms-employees')) {
      setEmployees([]);
      return undefined;
    }
    let active = true;
    apiClient.get('/employees').then(result => {
      if (active && result?.success && Array.isArray(result.data)) setEmployees(result.data);
    });
    return () => { active = false; };
  }, [currentUser?.id, currentUser?.role]);

  // Attendance
  const [attendance, setAttendance] = useState(() => safeParseArray('hts_attendance', initialAttendanceRecords));
  const refreshAttendance = useCallback(async () => {
    if (!currentUser || !canAccessScreen(currentUser, 'hrms-attendance')) return false;
    const result = await apiClient.get('/attendance');
    if (!result?.success || !Array.isArray(result.data)) return false;
    setAttendance(previous => JSON.stringify(previous) === JSON.stringify(result.data) ? previous : result.data);
    return true;
  }, [currentUser]);

  // Leave Requests
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leaveRequestsLoading, setLeaveRequestsLoading] = useState(false);
  const refreshLeaveRequests = useCallback(async () => {
    if (!currentUser || !canAccessScreen(currentUser, 'hrms-leaves')) {
      setLeaveRequests([]);
      setLeaveRequestsLoading(false);
      return false;
    }
    setLeaveRequestsLoading(true);
    const result = await apiClient.get('/leaves');
    if (result?.success && Array.isArray(result.data)) setLeaveRequests(result.data);
    else showToast({ title: 'Could not load leave requests', message: result?.message || 'The leave list could not be read from MySQL.', type: 'error' });
    setLeaveRequestsLoading(false);
    return Boolean(result?.success && Array.isArray(result.data));
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    try { localStorage.removeItem('hts_leaves'); } catch {}
    refreshLeaveRequests();
  }, [refreshLeaveRequests]);

  // AMC Contracts
  const [amcContracts, setAmcContracts] = useState([]);

  // Quotations
  const [quotations, setQuotations] = useState(() => safeParseArray('hts_quotations', initialQuotations));

  // Invoices
  const [invoices, setInvoices] = useState(() => safeParseArray('hts_invoices', initialInvoices));

  // Tasks
  const [tasks, setTasks] = useState([]);
  const [taskOptions, setTaskOptions] = useState({ employees: [], clients: [] });

  // Follow Ups
  const [followUps, setFollowUps] = useState(() => safeParseArray('hts_followups', initialFollowUps));

  // Global Toast Notifications
  const [toast, setToast] = useState(null);
  const [appDataLoadedForUser, setAppDataLoadedForUser] = useState(null);
  const [appDataLoadErrorForUser, setAppDataLoadErrorForUser] = useState(null);
  const appDataWriteQueue = useRef(Promise.resolve());
  const appDataSaveFailed = useRef(false);
  const showToast = useCallback((toastData) => {
    setToast(typeof toastData === 'string' ? { message: toastData, type: 'success' } : toastData);
  }, []);
  const hideToast = () => setToast(null);

  useEffect(() => {
    try { localStorage.removeItem('hts_amc'); } catch {}
    if (!currentUser?.id || !canAccessScreen(currentUser, 'amc')) {
      setAmcContracts([]);
      return undefined;
    }
    let active = true;
    let firstLoad = true;
    const loadContracts = async () => {
      const result = await apiClient.get('/amc');
      if (!active) return;
      if (result?.success && Array.isArray(result.data)) {
        setAmcContracts(result.data);
      } else if (firstLoad) {
        setAmcContracts([]);
        showToast({ title: 'AMC list not loaded', message: result?.message || 'Could not load AMC contracts from MySQL.', type: 'error' });
      }
      firstLoad = false;
    };
    loadContracts();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadContracts();
    }, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [currentUser?.id, currentUser?.role, showToast]);

  // Tasks have their own relational MySQL API. Do not hydrate them from app_state
  // or browser storage, because either can resurrect deleted/demo records.
  useEffect(() => {
    if (!currentUser?.id || !canAccessScreen(currentUser, 'tasks')) {
      setTasks([]);
      setTaskOptions({ employees: [], clients: [] });
      return undefined;
    }
    let active = true;
    let firstLoad = true;
    const loadTasksAndOptions = async () => {
      const [taskResult, optionsResult] = await Promise.all([apiClient.get('/tasks'), apiClient.get('/tasks/options')]);
      if (!active) return;
      if (taskResult?.success && Array.isArray(taskResult.data)) setTasks(taskResult.data);
      else if (firstLoad) {
        setTasks([]);
        showToast({ title: 'Tasks not loaded', message: taskResult?.message || 'Could not load tasks from MySQL.', type: 'error' });
      }
      if (optionsResult?.success && optionsResult.data) {
        setTaskOptions({
          employees: Array.isArray(optionsResult.data.employees) ? optionsResult.data.employees : [],
          clients: Array.isArray(optionsResult.data.clients) ? optionsResult.data.clients : []
        });
      } else if (firstLoad) {
        setTaskOptions({ employees: [], clients: [] });
        showToast({ title: 'Task options not loaded', message: optionsResult?.message || 'Could not load staff and clients from MySQL.', type: 'error' });
      }
      firstLoad = false;
    };
    loadTasksAndOptions();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadTasksAndOptions();
    }, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [currentUser?.id, currentUser?.role, showToast]);

  // Receipts / Payment Records
  const [receipts, setReceipts] = useState(() => safeParseArray('hts_receipts', []));

  // Dynamic Masters
  const [productMasters, setProductMasters] = useState([]);
  const [softwareTypes, setSoftwareTypes] = useState([]);
  const [softwareGroups, setSoftwareGroups] = useState([]);
  const [products, setProducts] = useState([]);
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [leadSources, setLeadSources] = useState(() => safeParseArray('hts_sources', leadSourcesList));
  const [industries, setIndustries] = useState(() => safeParseArray('hts_industries', industriesList));
  const [departments, setDepartments] = useState(() => safeParseArray('hts_departments', departmentsList));

  useEffect(() => {
    if (!currentUser?.id) {
      setProductMasters([]);
      setSoftwareTypes([]);
      setSoftwareGroups([]);
      setProducts([]);
      setCatalogProducts([]);
      return undefined;
    }
    let active = true;
    const loadCatalogs = async () => {
      if (canAccessScreen(currentUser, 'master')) {
        const [productResult, typeResult, groupResult] = await Promise.all([
          apiClient.get('/catalog/products'),
          apiClient.get('/catalog/software-types'),
          apiClient.get('/catalog/software-groups')
        ]);
        if (!active) return;
        if (productResult?.success && Array.isArray(productResult.data)) {
          setProductMasters(productResult.data);
          const uniqueProducts = [...new Map(productResult.data.map(product => [String(product.productName || '').trim().toLowerCase(), product]).filter(([name]) => name)).values()];
          setCatalogProducts(uniqueProducts);
          setProducts(uniqueProducts.map(product => product.productName));
        }
        if (typeResult?.success && Array.isArray(typeResult.data)) setSoftwareTypes(typeResult.data);
        if (groupResult?.success && Array.isArray(groupResult.data)) setSoftwareGroups(groupResult.data);
      } else if (canAccessScreen(currentUser, 'crm') || canAccessScreen(currentUser, 'client')) {
        const result = await apiClient.get('/catalog/product-options');
        if (active && result?.success && Array.isArray(result.data)) {
          const uniqueProducts = [...new Map(result.data.map(product => [String(product.productName || '').trim().toLowerCase(), product]).filter(([name]) => name)).values()];
          setCatalogProducts(uniqueProducts);
          setProducts(uniqueProducts.map(product => product.productName));
        }
      }
    };
    loadCatalogs();
    return () => { active = false; };
  }, [currentUser?.id, currentUser?.role]);

  const refreshCatalogProducts = useCallback(async () => {
    if (!currentUser?.id) return null;
    const result = await apiClient.get('/catalog/product-options');
    if (!result?.success || !Array.isArray(result.data)) {
      showToast({ title: 'Products not loaded', message: result?.message || 'Could not load products from Master Catalog.', type: 'error' });
      return null;
    }
    const uniqueProducts = [...new Map(result.data.map(product => [String(product.productName || '').trim().toLowerCase(), product]).filter(([name]) => name)).values()];
    setCatalogProducts(uniqueProducts);
    setProducts(uniqueProducts.map(product => product.productName));
    return uniqueProducts;
  }, [currentUser?.id, showToast]);

  const addProductMaster = async product => {
    const result = await apiClient.post('/catalog/products', product);
    if (!result?.success || !result.data) {
      showToast({ title: 'Product not saved', message: result?.message || 'Could not save the product to the database.', type: 'error' });
      return null;
    }
    setProductMasters(previous => [result.data, ...previous]);
    setCatalogProducts(previous => [...previous.filter(product => product.id !== result.data.id && product.productName.toLowerCase() !== result.data.productName.toLowerCase()), result.data]);
    setProducts(previous => previous.includes(result.data.productName) ? previous : [...previous, result.data.productName]);
    return result.data;
  };

  const addSoftwareType = async softwareType => {
    const result = await apiClient.post('/catalog/software-types', softwareType);
    if (!result?.success || !result.data) {
      showToast({ title: 'Software type not saved', message: result?.message || 'Could not save the software type to the database.', type: 'error' });
      return null;
    }
    setSoftwareGroups(previous => previous.some(group => group.id === result.data.groupId) ? previous : [...previous, { id: result.data.groupId, groupName: result.data.groupName }].sort((a, b) => a.groupName.localeCompare(b.groupName)));
    setSoftwareTypes(previous => [...previous, result.data].sort((a, b) => a.groupName.localeCompare(b.groupName) || a.typeName.localeCompare(b.typeName)));
    return result.data;
  };

  const deleteSoftwareType = async id => {
    const result = await apiClient.delete(`/catalog/software-types/${encodeURIComponent(id)}`);
    if (!result?.success) {
      showToast({ title: 'Software type not deleted', message: result?.message || 'Could not delete the software type.', type: 'error' });
      return false;
    }
    setSoftwareTypes(previous => previous.filter(type => type.id !== id));
    return true;
  };

  const deleteSoftwareGroup = async id => {
    const result = await apiClient.delete(`/catalog/software-groups/${encodeURIComponent(id)}`);
    if (!result?.success) {
      showToast({ title: 'Software group not deleted', message: result?.message || 'Could not delete the software group.', type: 'error' });
      return false;
    }
    setSoftwareGroups(previous => previous.filter(group => group.id !== id));
    return true;
  };

  const updateProductMaster = async (id, updated) => {
    const result = await apiClient.put(`/catalog/products/${encodeURIComponent(id)}`, updated);
    if (!result?.success || !result.data) {
      showToast({ title: 'Product not updated', message: result?.message || 'Could not update the database record.', type: 'error' });
      return null;
    }
    setProductMasters(previous => previous.map(product => product.id === id ? result.data : product));
    setCatalogProducts(previous => previous.map(product => product.id === id ? result.data : product));
    setProducts(previous => previous.map(name => name === productMasters.find(product => product.id === id)?.productName ? result.data.productName : name));
    return result.data;
  };

  const deleteProductMaster = async id => {
    const product = productMasters.find(item => item.id === id);
    const result = await apiClient.delete(`/catalog/products/${encodeURIComponent(id)}`);
    if (!result?.success) {
      showToast({ title: 'Product not deleted', message: result?.message || 'Could not delete the database record.', type: 'error' });
      return false;
    }
    setProductMasters(previous => previous.filter(item => item.id !== id));
    setCatalogProducts(previous => previous.filter(item => item.id !== id));
    if (product) setProducts(previous => previous.filter(name => name !== product.productName));
    return true;
  };

  const addProduct = (p) => setProducts(prev => prev.includes(p) ? prev : [...prev, p]);
  const removeProduct = (p) => setProducts(prev => prev.filter(item => item !== p));
  const addLeadSource = (s) => setLeadSources(prev => prev.includes(s) ? prev : [...prev, s]);
  const removeLeadSource = (s) => setLeadSources(prev => prev.filter(item => item !== s));
  const addIndustry = (i) => setIndustries(prev => prev.includes(i) ? prev : [...prev, i]);
  const removeIndustry = (i) => setIndustries(prev => prev.filter(item => item !== i));

  // Persistence to localStorage
  useEffect(() => {
    persistLocalValue('hts_settings', settings);
    persistLocalValue('hts_enquiries', enquiries);
    persistLocalValue('hts_customers', customers);
    persistLocalValue('hts_ledgers', ledgers);
    persistLocalValue('hts_vouchers', vouchers);
    persistLocalValue('hts_attendance', attendance);
    persistLocalValue('hts_quotations', quotations);
    persistLocalValue('hts_invoices', invoices);
    persistLocalValue('hts_followups', followUps);
    persistLocalValue('hts_receipts', receipts);
    persistLocalValue('hts_sources', leadSources);
    persistLocalValue('hts_industries', industries);
    persistLocalValue('hts_departments', departments);
    if (currentUser) {
      localStorage.setItem('hts_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('hts_user');
    }
  }, [settings, enquiries, customers, ledgers, vouchers, employees, attendance, quotations, invoices, followUps, receipts, leadSources, industries, departments, currentUser]);

  // MySQL persistence for CRM collections that are edited across the app.
  // Local state remains responsive, while the database is hydrated on login
  // and receives each debounced change after hydration completes.
  useEffect(() => {
    if (!currentUser?.id) {
      setAppDataLoadedForUser(null);
      setAppDataLoadErrorForUser(null);
      return undefined;
    }

    let active = true;
    setAppDataLoadedForUser(null);
    setAppDataLoadErrorForUser(null);
    apiClient.get('/app-data').then(result => {
      if (!active) return;
      if (!result?.success || !result.data || typeof result.data !== 'object') {
        console.error('[App data] Could not hydrate CRM data from MySQL:', result?.message || 'Unknown API error');
        setAppDataLoadErrorForUser(currentUser.id);
        return;
      }

      const remote = result.data;
      const hydrateArray = (key, setter) => {
        if (Array.isArray(remote[key])) setter(remote[key]);
      };
      hydrateArray('customers', setCustomers);
      hydrateArray('ledgers', setLedgers);
      hydrateArray('vouchers', setVouchers);
      hydrateArray('attendance', setAttendance);
      hydrateArray('quotations', setQuotations);
      hydrateArray('invoices', setInvoices);
      hydrateArray('receipts', setReceipts);
      hydrateArray('followUps', setFollowUps);
      if (!canAccessScreen(currentUser, 'client')) setCustomers([]);
      if (!canAccessScreen(currentUser, 'accounts')) setInvoices([]);
      if (!canAccessScreen(currentUser, 'crm')) setFollowUps([]);
      if (!canAccessScreen(currentUser, 'accounts') && !canAccessScreen(currentUser, 'client')) setReceipts([]);
      hydrateArray('leadSources', setLeadSources);
      hydrateArray('industries', setIndustries);
      hydrateArray('departments', setDepartments);
      if (remote.settings && typeof remote.settings === 'object' && !Array.isArray(remote.settings)) setSettings(normalizeCompanySettings(remote.settings));
      setAppDataLoadErrorForUser(null);
      setAppDataLoadedForUser(currentUser.id);
    }).catch(error => {
      if (!active) return;
      console.error('[App data] Could not hydrate CRM data from MySQL:', error);
      setAppDataLoadErrorForUser(currentUser.id);
    });

    return () => { active = false; };
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser?.id || appDataLoadedForUser !== currentUser.id) return undefined;

    const snapshot = {
      customers,
      ledgers,
      vouchers,
      attendance,
      settings,
      quotations,
      invoices,
      receipts,
      followUps,
      leadSources,
      industries,
      departments
    };
    const timer = setTimeout(() => {
      appDataWriteQueue.current = appDataWriteQueue.current
        .catch(() => undefined)
        .then(() => apiClient.put('/app-data', { data: snapshot }))
        .then(result => {
          if (!result?.success) {
            console.error('[App data] MySQL save failed:', result?.message || 'Unknown API error');
            if (!appDataSaveFailed.current) {
              showToast({ title: 'Database save failed', message: result?.message || 'Changes could not be saved to MySQL.', type: 'error' });
            }
            appDataSaveFailed.current = true;
            return;
          }
          appDataSaveFailed.current = false;
        });
    }, 500);

    return () => clearTimeout(timer);
  }, [appDataLoadedForUser, currentUser?.id, customers, ledgers, vouchers, attendance, settings, quotations, invoices, receipts, followUps, leadSources, industries, departments, showToast]);

  // Navigate helper
  const navigateTo = (tab, subTab = '') => {
    if (!canAccessRoute(currentUser, tab, subTab)) {
      setActiveTab('dashboard');
      setActiveSubTab('');
      return;
    }
    setActiveTab(tab);
    setActiveSubTab(subTab || defaultRouteForModule(currentUser, tab));
  };

  // --- Enquiries Methods ---
  const saveEnquiryToDatabase = (enquiry) => {
    if (!enquiry?.id) return;
    apiClient.put(`/enquiries/${encodeURIComponent(enquiry.id)}`, enquiry).then((result) => {
      if (result?.success && result.data) {
        setEnquiries(prev => prev.map(item => item.id === enquiry.id ? result.data : item));
      } else {
        showToast({ title: 'Enquiry save failed', message: result?.message || 'Could not save this enquiry to MySQL.', type: 'error' });
      }
    });
  };

  const addEnquiry = async (enquiryData) => {
    const clientToken = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const newEnqNo = enquiryData.enquiryNo || `ENQ-${Date.now()}-${clientToken.slice(0, 8).toUpperCase()}`;
    const quotationVal = Number(enquiryData.quotationValue) || Number(enquiryData.budget) || 0;
    const amcVal = Number(enquiryData.amcValue) || 0;

    const newEnq = {
      id: enquiryData.id || `enq-${clientToken}`,
      enquiryNo: newEnqNo,
      date: enquiryData.date || new Date().toISOString().split('T')[0],
      customerName: enquiryData.customerName,
      companyName: enquiryData.companyName,
      phone: enquiryData.phone,
      email: enquiryData.email || '',
      state: enquiryData.state || 'Tamil Nadu',
      district: enquiryData.district || 'Chennai',
      area: enquiryData.area || '',
      productCatalogId: enquiryData.productCatalogId || null,
      nextFollowUpDate: enquiryData.nextFollowUpDate || getLocalDateString(new Date(Date.now() + 3 * 86400000)),
      projectName: enquiryData.projectName || enquiryData.interestedProduct || '',
      projectRemark: enquiryData.projectRemark || enquiryData.notes || '',
      totalBranches: Number(enquiryData.totalBranches) || 1,
      quotationValue: quotationVal,
      amcValue: amcVal,
      budget: quotationVal,
      interestedProduct: enquiryData.interestedProduct || enquiryData.projectName || '',
      leadSource: enquiryData.leadSource || 'Direct Website',
      industry: enquiryData.industry || 'General',
      status: enquiryData.status || 'New',
      assignedToName: enquiryData.assignedToName || currentUser?.name || 'Administrator',
      notes: enquiryData.notes || enquiryData.projectRemark || '',
      priority: enquiryData.priority || 'Medium',
      createdAt: new Date().toISOString()
    };
    const result = await apiClient.post('/enquiries', newEnq);
    if (!result?.success || !result.data) {
      showToast({ title: 'Enquiry create failed', message: result?.message || 'Could not save the enquiry to MySQL.', type: 'error' });
      return null;
    }
    setEnquiries(previous => [result.data, ...previous.filter(item => item.id !== result.data.id && item.enquiryNo !== result.data.enquiryNo)]);
    return result.data;
  };

  const updateEnquiry = async (id, updated) => {
    const current = enquiries.find(e => e.id === id);
    if (!current) return null;
    const next = { ...current, ...updated };
    setEnquiries(prev => prev.map(e => e.id === id ? next : e));
    try {
      const result = await apiClient.put(`/enquiries/${encodeURIComponent(id)}`, next);
      if (result?.success && result.data) {
        setEnquiries(prev => prev.map(item => item.id === id ? result.data : item));
        return result.data;
      }
      setEnquiries(prev => prev.map(item => item.id === id && item === next ? current : item));
      showToast({ title: 'Enquiry update failed', message: result?.message || 'Could not update the enquiry in MySQL.', type: 'error' });
      return null;
    } catch (error) {
      setEnquiries(prev => prev.map(item => item.id === id && item === next ? current : item));
      showToast({ title: 'Enquiry update failed', message: error?.message || 'Could not update the enquiry in MySQL.', type: 'error' });
      return null;
    }
  };

  const addEnquiryInteraction = async (enquiryId, interactionData) => {
    const newInteraction = {
      id: `int-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type: interactionData.type || 'Phone Call',
      date: interactionData.date || new Date().toISOString().split('T')[0],
      time: interactionData.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      summary: interactionData.summary || 'Client Follow-up',
      notes: interactionData.notes || '',
      outcome: interactionData.outcome || '',
      nextFollowUp: interactionData.nextFollowUp || '',
      loggedBy: interactionData.loggedBy || currentUser?.name || 'Administrator',
      createdAt: new Date().toISOString()
    };

    const current = enquiries.find(e => String(e.id) === String(enquiryId));
    if (!current) {
      showToast({ title: 'Interaction not saved', message: 'This enquiry is no longer available. Refresh the enquiry list and try again.', type: 'error' });
      return null;
    }
    const updated = {
      ...current,
      interactions: [newInteraction, ...(Array.isArray(current.interactions) ? current.interactions : [])],
      ...(interactionData.nextFollowUp ? { nextFollowUpDate: interactionData.nextFollowUp } : {}),
      ...(interactionData.leadStatus ? { status: interactionData.leadStatus } : {})
    };
    setEnquiries(prev => prev.map(e => String(e.id) === String(enquiryId) ? updated : e));
    try {
      const result = await apiClient.put(`/enquiries/${encodeURIComponent(enquiryId)}`, updated);
      if (result?.success && result.data) {
        setEnquiries(prev => prev.map(item => String(item.id) === String(enquiryId) ? result.data : item));
        return result.data.interactions?.find(interaction => interaction.id === newInteraction.id) || newInteraction;
      }
      setEnquiries(prev => prev.map(item => item === updated ? current : item));
      showToast({ title: 'Interaction not saved', message: result?.message || 'Could not save the interaction to MySQL.', type: 'error' });
      return null;
    } catch (error) {
      setEnquiries(prev => prev.map(item => item === updated ? current : item));
      showToast({ title: 'Interaction not saved', message: error?.message || 'Could not save the interaction to MySQL. Check your connection and try again.', type: 'error' });
      return null;
    }
  };

  // Meta Lead Ads & Inbound Sync Handler
  const addInboundMetaLead = async (metaLeadData = {}) => {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const lead = await addEnquiry({
      companyName: metaLeadData.companyName || `Meta Ad Lead #${randomSuffix}`,
      customerName: metaLeadData.customerName || `Client Prospect ${randomSuffix}`,
      phone: metaLeadData.phone || `+91 9840${Math.floor(100000 + Math.random() * 900000)}`,
      email: metaLeadData.email || `lead${randomSuffix}@gmail.com`,
      projectName: metaLeadData.projectName || '',
      interestedProduct: metaLeadData.interestedProduct || '',
      leadSource: 'Meta (Facebook / Instagram Lead Ads)',
      state: metaLeadData.state || 'Tamil Nadu',
      district: metaLeadData.district || 'Chennai',
      quotationValue: Number(metaLeadData.quotationValue) || 220000,
      amcValue: Number(metaLeadData.amcValue) || 35000,
      notes: `Meta Instant Lead Ad Form Submission • Campaign: ${metaLeadData.campaignName || 'Meta Enterprise ERP Campaign 2026'} • Ad ID: meta_lead_${randomSuffix}`,
      status: 'New'
    });

    if (lead && showToast) {
      showToast({
        title: '⚡ New Inbound Meta Lead Received!',
        message: `Lead from "${lead.companyName}" (${lead.customerName}) auto-synced into CRM pipeline.`,
        type: 'success'
      });
    }
    return lead;
  };

  // WhatsApp Cloud API Send Message Handler
  const sendWhatsAppCloudMessage = () => {
    showToast({ title: 'WhatsApp Cloud API is not connected', message: 'No backend delivery integration is configured, so this message was not sent or logged as delivered.', type: 'error' });
    return { success: false, message: 'WhatsApp Cloud API backend integration is not configured.' };
  };

  const updateLeadStatus = (enquiryId, newStatus, reason = '') => {
    const current = enquiries.find(e => e.id === enquiryId);
    if (!current) return;
    const existingInteractions = Array.isArray(current.interactions) ? current.interactions : [];
    const statusLog = {
      id: `int-${Date.now()}`,
      type: 'Status Change',
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      summary: `Lead status changed: ${current.status} âž” ${newStatus}`,
      notes: reason ? `${reason}` : `Updated lead status from ${current.status} to ${newStatus}.`,
      outcome: `Current Status: ${newStatus}`,
      nextFollowUp: current.nextFollowUpDate || '',
      loggedBy: currentUser?.name || 'Administrator',
      createdAt: new Date().toISOString()
    };
    const updatedEnquiry = { ...current, status: newStatus, interactions: [statusLog, ...existingInteractions] };
    setEnquiries(prev => prev.map(e => {
      if (e.id === enquiryId) {
        const existingInteractions = Array.isArray(e.interactions) ? e.interactions : [];
        const statusLog = {
          id: `int-${Date.now()}`,
          type: 'Status Change',
          date: new Date().toISOString().split('T')[0],
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          summary: `Lead status changed: ${e.status} ➔ ${newStatus}`,
          notes: reason ? `${reason}` : `Updated lead status from ${e.status} to ${newStatus}.`,
          outcome: `Current Status: ${newStatus}`,
          nextFollowUp: e.nextFollowUpDate || '',
          loggedBy: currentUser?.name || 'Administrator',
          createdAt: new Date().toISOString()
        };
        return {
          ...e,
          status: newStatus,
          interactions: [statusLog, ...existingInteractions]
        };
      }
      return e;
    }));
    saveEnquiryToDatabase(updatedEnquiry);
  };

  const updateClientContactInfo = (enquiryId, contactData) => {
    const current = enquiries.find(e => e.id === enquiryId);
    if (!current) return;
    const updatedEnquiry = {
      ...current,
      ...Object.fromEntries(Object.entries(contactData).map(([key, value]) => [key, key === 'totalBranches' ? Number(value) : value]))
    };
    setEnquiries(prev => prev.map(e => e.id === enquiryId ? updatedEnquiry : e));
    saveEnquiryToDatabase(updatedEnquiry);
  };

  const deleteEnquiry = async (id) => {
    const result = await apiClient.delete(`/enquiries/${encodeURIComponent(id)}`);
    if (!result?.success) throw new Error(result?.message || 'Could not delete the enquiry from MySQL.');
    setEnquiries(prev => prev.filter(e => e.id !== id));
    return true;
  };

  const convertEnquiryToClient = async (enquiryIdOrObj, commercial = {}) => {
    let enq = null;
    if (typeof enquiryIdOrObj === 'object' && enquiryIdOrObj !== null) {
      enq = enquiries.find(e => e.id === enquiryIdOrObj.id || e.enquiryNo === enquiryIdOrObj.enquiryNo) || enquiryIdOrObj;
    } else {
      enq = enquiries.find(e => e.id === enquiryIdOrObj || e.enquiryNo === enquiryIdOrObj);
    }
    if (!enq) return null;

    if (enq.convertedClientId) {
      const existingCustomer = customers.find(customer => customer.customerId === enq.convertedClientId);
      if (existingCustomer) return { customer: existingCustomer, invoice: null };
    }

    const currentYear = new Date().getFullYear();
    const conversionKey = String(enq.id || enq.enquiryNo || `enquiry-${Date.now()}`).replace(/[^a-z0-9]/gi, '').toUpperCase();
    const newCustomerRecordId = `cus-${conversionKey.slice(-60)}`;
    const newCustomerId = enq.convertedClientId || `CLI-${conversionKey.slice(-28)}`;
    const addressStr = enq.address || [enq.area, enq.district, enq.state].filter(Boolean).join(', ') || 'Enterprise Address on file';
    const quotationVal = Number(commercial.softwarePrice ?? enq.quotationValue ?? enq.budget) || 0;
    const amcVal = Number(commercial.amcAmount ?? enq.amcValue) || 0;
    const branchCount = Math.max(1, Number(commercial.branchCount ?? enq.totalBranches) || 1);
    const projectScopeStr = enq.projectRemark || enq.notes || enq.projectName || enq.interestedProduct || 'Full ERP Deployment';
    const deploymentLocation = [enq.area, enq.district, enq.state].filter(Boolean).join(', ') || 'Head Office';
    const isGst = commercial.isGst !== false;
    const isInterState = commercial.isInterState ?? ((enq.state || 'Tamil Nadu').toLowerCase() !== String(settings.state || 'Tamil Nadu').toLowerCase());
    const expectedInvoiceTotal = quotationVal + amcVal + (isGst ? Math.round(quotationVal * 0.18) : 0);
    const advanceAmount = Math.max(0, Number(commercial.advanceAmount) || 0);
    if (advanceAmount > expectedInvoiceTotal) {
      showToast({ title: 'Advance amount is too high', message: 'Advance cannot be greater than the invoice total.', type: 'error' });
      return null;
    }
    const balanceAmount = expectedInvoiceTotal - advanceAmount;
    const invoiceNo = `INV-${currentYear}-${String(invoices.length + 1).padStart(4, '0')}`;
    const productName = enq.interestedProduct || enq.projectName || 'Enterprise Software Suite';

    const newCustomer = {
      id: newCustomerRecordId,
      customerId: newCustomerId,
      name: enq.customerName || 'Contact Representative',
      companyName: enq.companyName || 'Enterprise Client',
      phone: enq.phone || '',
      alternatePhone: enq.alternatePhone || '',
      email: enq.email || '',
      website: enq.website || '',
      state: enq.state || 'Tamil Nadu',
      district: enq.district || 'Chennai',
      area: enq.area || '',
      address: addressStr,
      gstin: enq.gstin || '33AABCT9988D1Z4',
      branches: branchCount,
      totalBranches: branchCount,
      branchName: deploymentLocation,
      projectName: enq.projectName || enq.interestedProduct || 'Software System Suite',
      projectScope: projectScopeStr,
      activeProducts: [productName],
      totalOrdersValue: expectedInvoiceTotal,
      quotationAmount: expectedInvoiceTotal,
      pendingOutstanding: expectedInvoiceTotal,
      amcValue: amcVal,
      amcDueAmount: amcVal,
      amcPlan: 'Standard AMC Support & Maintenance',
      amcExpiry: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
      convertedFromEnquiry: enq.enquiryNo || 'ENQ-DIRECT',
      convertedDate: new Date().toISOString().split('T')[0],
      advanceAmount,
      balanceAmount,
      paymentMode: commercial.paymentMode || '',
      paymentReference: commercial.paymentReference || '',
      status: 'Active',
      createdAt: new Date().toISOString().split('T')[0]
    };

    let savedAmc = null;
    if (amcVal > 0) {
      const startDate = new Date().toISOString().slice(0, 10);
      const end = new Date(`${startDate}T12:00:00`);
      end.setFullYear(end.getFullYear() + 1);
      const result = await apiClient.post('/amc', {
        id: `amc-${conversionKey.slice(-59)}`,
        customer: { ...newCustomer, pendingOutstanding: expectedInvoiceTotal, amcDueAmount: 0 },
        companyName: newCustomer.companyName,
        productName,
        startDate,
        endDate: end.toISOString().slice(0, 10),
        amcAmount: amcVal,
        // The first AMC period is already part of the conversion invoice.
        dueAmount: 0,
        notes: projectScopeStr
      });
      if (!result?.success || !result.data) {
        showToast({ title: 'Client conversion stopped', message: result?.message || 'AMC details could not be saved to MySQL.', type: 'error' });
        return null;
      }
      savedAmc = result.data;
      setAmcContracts(previous => [savedAmc, ...previous.filter(contract => contract.id !== savedAmc.id)]);
    }

    // 1. Add to Customer directory collection (Client store)
    setCustomers(prev => [newCustomer, ...prev.filter(c => c.customerId !== newCustomerId)]);

    const invoiceItems = [{
      sac: '998314',
      description: `${productName} software license and deployment - ${deploymentLocation} (${branchCount} license units)`,
      qty: 1,
      rate: quotationVal,
      amount: quotationVal,
      taxable: true
    }];
    if (amcVal > 0) {
      invoiceItems.push({
        sac: '998713',
        description: `Annual maintenance and support - ${deploymentLocation}`,
        qty: 1,
        rate: amcVal,
        amount: amcVal,
        taxable: false
      });
    }
    const invoice = addInvoice({
      invoiceNo,
      date: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      companyName: newCustomer.companyName,
      customerId: newCustomer.customerId,
      clientId: newCustomer.id,
      clientName: newCustomer.name,
      phone: newCustomer.phone,
      email: newCustomer.email,
      state: newCustomer.state,
      gstin: newCustomer.gstin,
      branchName: deploymentLocation,
      branchCount,
      paymentMode: commercial.paymentMode || '',
      paymentReference: commercial.paymentReference || '',
      paymentTerms: 'Balance due within 15 days from invoice date.',
      isGst,
      isInterState,
      taxRate: 18,
      paidAmount: advanceAmount,
      items: invoiceItems
    });

    setCustomers(prev => prev.map(customer => customer.id === newCustomer.id
      ? { ...customer, pendingOutstanding: invoice.totalAmount, amcDueAmount: 0, totalDealValue: invoice.totalAmount }
      : customer));

    if (advanceAmount > 0) {
      recordPaymentReceipt({
        customerId: newCustomer.id,
        customerRecord: newCustomer,
        customerName: newCustomer.name,
        companyName: newCustomer.companyName,
        amount: advanceAmount,
        invoiceOutstanding: invoice.totalAmount,
        amcOutstanding: 0,
        previousBalance: invoice.totalAmount,
        appliedToInvoice: advanceAmount,
        appliedToAmc: 0,
        advanceAmount: 0,
        mode: commercial.paymentMode,
        referenceNo: commercial.paymentReference,
        settlementCategory: `Advance received for ${invoiceNo}`,
        notes: `Advance received during enquiry conversion for invoice ${invoiceNo}.`
      });
    }

    // 3. Update Enquiry status & record an audit interaction log
    const conversionLog = {
      id: `int-${Date.now()}`,
      type: 'Conversion',
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      summary: `Converted to Active Client (${newCustomerId})`,
      notes: `Transferred company profile, project scope "${projectScopeStr}", ${branchCount} branch(es), contract valuation ₹${quotationVal.toLocaleString('en-IN')}, AMC ₹${amcVal.toLocaleString('en-IN')}, advance ₹${advanceAmount.toLocaleString('en-IN')}, balance ₹${balanceAmount.toLocaleString('en-IN')}.`,
      outcome: `Client ID: ${newCustomerId}`,
      nextFollowUp: '',
      loggedBy: currentUser?.name || 'Administrator',
      createdAt: new Date().toISOString()
    };

    setEnquiries(prev => prev.map(e => {
      if (e.id === enq.id || e.enquiryNo === enq.enquiryNo) {
        const existingInteractions = Array.isArray(e.interactions) ? e.interactions : [];
        return {
          ...e,
          status: 'Converted',
          convertedClientId: newCustomerId,
          convertedDate: new Date().toISOString().split('T')[0],
          nextFollowUpDate: '',
          interactions: [conversionLog, ...existingInteractions]
        };
      }
      return e;
    }));
    saveEnquiryToDatabase({
      ...enq,
      status: 'Converted',
      convertedClientId: newCustomerId,
      convertedDate: new Date().toISOString().split('T')[0],
      nextFollowUpDate: '',
      interactions: [conversionLog, ...(Array.isArray(enq.interactions) ? enq.interactions : [])]
    });

    // 4. Trigger Toast Notification
    showToast({
      title: 'Deal Closed & Client Successfully Onboarded!',
      message: `"${newCustomer.companyName}" registered as ${newCustomerId}. Invoice ${invoiceNo} is ready.`,
      type: 'success',
      duration: 6000,
      action: {
        label: 'View Active Clients',
        onClick: () => navigateTo('client', 'client-active')
      }
    });

    navigateTo('client', 'client-active');
    return { customer: newCustomer, invoice, amc: savedAmc };
  };

  // --- Customers Methods ---
  const addCustomer = (customerData) => {
    const newCusId = customerData.customerId || generateCustomerId(customers);
    const newCus = {
      id: `cus-${Date.now()}`,
      customerId: newCusId,
      name: customerData.name,
      companyName: customerData.companyName,
      phone: customerData.phone,
      email: customerData.email || '',
      address: customerData.address || '',
      gstin: customerData.gstin || '',
      activeProducts: customerData.activeProducts || [],
      totalOrdersValue: Number(customerData.totalOrdersValue) || 0,
      pendingOutstanding: Number(customerData.pendingOutstanding) || 0,
      amcDueAmount: Number(customerData.amcDueAmount) || 0,
      status: customerData.status || 'Active',
      createdAt: new Date().toISOString().split('T')[0]
    };
    setCustomers(prev => [newCus, ...prev]);
    return newCus;
  };

  const updateCustomer = (id, updated) => {
    setCustomers(prev => prev.map(c => (c.id === id || c.customerId === id) ? { ...c, ...updated } : c));
  };

  const deleteCustomer = async (id) => {
    const result = await apiClient.delete(`/customers/${encodeURIComponent(id)}`);
    if (!result?.success) {
      showToast({ title: 'Customer not deleted', message: result?.message || 'Could not remove this customer from MySQL.', type: 'error' });
      return false;
    }
    setCustomers(prev => prev.filter(c => c.id !== id && c.customerId !== id));
    return true;
  };

  // --- Ledgers & Accounts Methods ---
  const addLedger = (ledgerData) => {
    const newLedger = {
      id: `led-${Date.now()}`,
      name: ledgerData.name,
      group: ledgerData.group,
      openingBalance: Number(ledgerData.openingBalance) || 0,
      openingType: ledgerData.openingType || 'Dr',
      currentBalance: Number(ledgerData.openingBalance) || 0,
      contactPerson: ledgerData.contactPerson || '',
      phone: ledgerData.phone || '',
      email: ledgerData.email || ''
    };
    setLedgers(prev => [...prev, newLedger]);
    return newLedger;
  };

  const addVoucher = (voucherData) => {
    const newVoucherNo = voucherData.voucherNo || `VCH-${1000 + vouchers.length + 1}`;
    const amount = Number(voucherData.amount) || 0;

    const debitLedger = ledgers.find(l => l.id === voucherData.debitLedgerId);
    const creditLedger = ledgers.find(l => l.id === voucherData.creditLedgerId);

    const debitAmount = voucherData.voucherType === 'Receipt' ? amount :
                        voucherData.voucherType === 'Sales' ? amount :
                        voucherData.voucherType === 'Journal' ? amount :
                        (typeof voucherData.debitAmount === 'number' ? voucherData.debitAmount : 0);
    const creditAmount = voucherData.voucherType === 'Payment' ? amount :
                         voucherData.voucherType === 'Purchase' ? amount :
                         voucherData.voucherType === 'Journal' ? amount :
                         (typeof voucherData.creditAmount === 'number' ? voucherData.creditAmount : 0);

    const partyName = voucherData.partyName || 
      (voucherData.voucherType === 'Receipt' || voucherData.voucherType === 'Sales' ? (creditLedger?.name || voucherData.creditLedgerName) : (debitLedger?.name || voucherData.debitLedgerName)) || 'General Account';
    const ledgerName = voucherData.ledgerName || 
      (voucherData.voucherType === 'Receipt' || voucherData.voucherType === 'Sales' ? (debitLedger?.name || voucherData.debitLedgerName) : (creditLedger?.name || voucherData.creditLedgerName)) || 'Ledger Head';

    const newVoucher = {
      id: `vch-${Date.now()}`,
      voucherNo: newVoucherNo,
      voucherType: voucherData.voucherType,
      date: voucherData.date || new Date().toISOString().split('T')[0],
      debitLedgerId: voucherData.debitLedgerId,
      debitLedgerName: debitLedger ? debitLedger.name : voucherData.debitLedgerName,
      creditLedgerId: voucherData.creditLedgerId,
      creditLedgerName: creditLedger ? creditLedger.name : voucherData.creditLedgerName,
      amount,
      debitAmount,
      creditAmount,
      partyName,
      ledgerName,
      referenceNo: voucherData.referenceNo || '',
      chequeNo: voucherData.chequeNo || '',
      narration: voucherData.narration || '',
      createdBy: currentUser?.name || 'Administrator'
    };

    setVouchers(prev => [newVoucher, ...prev]);

    // Recalculate Ledger Balances
    setLedgers(prev => prev.map(l => {
      if (l.id === voucherData.debitLedgerId) {
        return { ...l, currentBalance: (l.currentBalance || 0) + amount };
      }
      if (l.id === voucherData.creditLedgerId) {
        return { ...l, currentBalance: (l.currentBalance || 0) - amount };
      }
      return l;
    }));

    return newVoucher;
  };

  // --- Employee & HRMS Methods ---
  const addEmployee = async (empData) => {
    const nextNum = employees.length + 1;
    const empCode = empData.empCode || `STF-${100 + nextNum}`;
    const payload = {
      ...empData,
      empCode,
      department: empData.department || 'Engineering',
      designation: empData.designation || 'Associate Software Engineer',
      role: empData.role || 'Developer',
      permissions: Array.isArray(empData.permissions) ? empData.permissions : defaultScreensForRole(empData.role || 'Developer'),
      shiftStart: empData.shiftStart || empData.loginFromTime || '09:30 AM',
      shiftEnd: empData.shiftEnd || empData.loginToTime || '06:00 PM',
      joinDate: empData.joinDate || new Date().toISOString().split('T')[0],
      basicSalary: Number(empData.basicSalary) || 0,
      hra: Number(empData.hra) || 0,
      allowances: Number(empData.allowances) || 0,
      incentives: Number(empData.incentives) || 0,
      deductions: Number(empData.deductions) || 0,
      status: empData.status || 'Active'
    };
    const result = await apiClient.post('/employees', payload);
    if (!result?.success || !result.data) throw new Error(result?.message || 'Employee could not be saved in MySQL.');
    setEmployees(prev => [result.data, ...prev]);
    return result.data;
  };

  const updateEmployee = async (id, updated) => {
    const result = await apiClient.put(`/employees/${encodeURIComponent(id)}`, updated);
    if (!result?.success || !result.data) throw new Error(result?.message || 'Employee update could not be saved in MySQL.');
    setEmployees(prev => prev.map(employee => employee.id === id ? result.data : employee));
    return result.data;
  };

  const deleteEmployee = async (id) => {
    const result = await apiClient.delete(`/employees/${encodeURIComponent(id)}`);
    if (!result?.success) throw new Error(result?.message || 'Employee could not be deleted from MySQL.');
    setEmployees(prev => prev.filter(e => e.id !== id && e.employeeId !== id && e.empCode !== id));
    return true;
  };

  const clockInEmployee = (employeeId) => {
    const today = getLocalDateString();
    const existing = attendance.find(a => a.employeeId === employeeId && a.date === today);
    if (existing) {
      // Clock out
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setAttendance(prev => prev.map(a => (a.employeeId === employeeId && a.date === today) ? { ...a, clockOut: timeStr } : a));
    } else {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const newAtt = {
        id: `att-${Date.now()}`,
        employeeId,
        date: today,
        clockIn: timeStr,
        clockOut: '',
        status: 'Present',
        workHours: 8.5
      };
      setAttendance(prev => [newAtt, ...prev]);
    }
  };

  const clockOutEmployee = (employeeId) => {
    const today = getLocalDateString();
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setAttendance(prev => prev.map(a => (a.employeeId === employeeId && a.date === today) ? { ...a, clockOut: timeStr } : a));
  };

  const punchOutEmployee = async (employeeId) => {
    const now = new Date();
    const today = getLocalDateString(now);
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const empId = employeeId || currentUser?.id || currentUser?.empCode;
    const currentUserIds = [currentUser?.id, currentUser?.empCode, currentUser?.employeeId].filter(Boolean).map(String);
    const isSelfPunchOut = !employeeId || currentUserIds.includes(String(employeeId));

    if (isSelfPunchOut) {
      const result = await authService.submitPunchOut({ employeeId: empId });
      if (!result?.success || !result.record) {
        showToast({ title: 'Punch-out was not saved', message: result?.message || 'Could not save punch-out to MySQL.', type: 'error' });
        return false;
      }
      markAttendanceRecord(result.record);
      showToast({ title: 'Daily Session Ended: Punch Out Recorded', message: `Punched out at ${result.record.clockOut}. Work hours were saved to MySQL.`, type: 'success', duration: 5000 });
      return true;
    }

    setAttendance(prev => prev.map(a => {
      const match = String(a.employeeId) === String(empId) || (isSelfPunchOut && !a.employeeId && a.employeeName === currentUser?.name);
      if (match && a.date === today) {
        // Calculate effective daily working hours
        let calculatedHours = 0;
        if (a.clockInAt && Number.isFinite(new Date(a.clockInAt).getTime())) {
          calculatedHours = Math.max(0, Number(((now - new Date(a.clockInAt)) / (1000 * 60 * 60)).toFixed(2)));
        } else if (a.clockIn && a.clockIn !== '--') {
          const matchTime = a.clockIn.match(/(\d+):(\d+)\s*(AM|PM)/i);
          if (matchTime) {
            let h = parseInt(matchTime[1], 10);
            const m = parseInt(matchTime[2], 10);
            const ampm = matchTime[3].toUpperCase();
            if (ampm === 'PM' && h < 12) h += 12;
            if (ampm === 'AM' && h === 12) h = 0;
            const inDate = new Date();
            inDate.setHours(h, m, 0, 0);
            if (inDate > now) inDate.setDate(inDate.getDate() - 1);
            calculatedHours = Math.max(0, Number(((now - inDate) / (1000 * 60 * 60)).toFixed(1)));
          }
        }
        const matchedEmployee = employees.find(employee => employee.id === a.employeeId || employee.employeeId === a.employeeId || employee.empCode === a.employeeId);
        const standardHours = Math.max(1, Number(matchedEmployee?.dailyWorkingHours || matchedEmployee?.workHoursPerDay) || 8.5);
        const isOvertime = calculatedHours > standardHours;
        const overtimeHours = isOvertime ? Number((calculatedHours - standardHours).toFixed(1)) : 0;

        return {
          ...a,
          clockOut: timeStr,
          clockOutAt: now.toISOString(),
          workHours: calculatedHours,
          workMinutes: Math.round(calculatedHours * 60),
          status: calculatedHours < 4 ? 'Half Day' : a.status,
          isHalfDay: calculatedHours < 4,
          isOvertime,
          overtimeHours
        };
      }
      return a;
    }));

    showToast({
      title: isSelfPunchOut ? 'Daily Session Ended: Punch Out Recorded' : 'Employee Punch Out Recorded',
      message: `${isSelfPunchOut ? 'Your' : 'Employee'} punch-out was recorded at ${timeStr}. Work hours were updated.`,
      type: 'success',
      duration: 5000
    });
  };

  // Helper to check whether a user currently has an open punch session for this date.
  const checkUserPunchedInForDate = (user, dateStr = getLocalDateString()) => {
    if (!user) return false;
    const userId = user.id || user.empCode || user.employeeId || user.username;
    
    // Check specific localStorage punch keys: attendance_${userId}_${todayDate}
    const possibleKeys = [
      `attendance_${user.id}_${dateStr}`,
      `attendance_${user.empCode}_${dateStr}`,
      `attendance_${user.username}_${dateStr}`,
      `attendance_${user.employeeId}_${dateStr}`,
      `attendance_${userId}_${dateStr}`
    ].filter(Boolean);
    
    for (const key of possibleKeys) {
      try {
        const item = localStorage.getItem(key);
        if (item) {
          const parsed = JSON.parse(item);
          if (parsed && parsed.punchedIn === true && !parsed.clockOut && !parsed.clockOutAt) {
            return true;
          }
        }
      } catch (e) {
        // ignore parsing error
      }
    }

    // Also check App attendance records array for matching date & present status
    return attendance.some(a => 
      (a.employeeId === user.id || 
       a.employeeId === user.empCode || 
       a.employeeId === user.employeeId || 
       a.employeeId === userId || 
       a.employeeName === user.name) &&
      a.date === dateStr &&
      ['Present', 'Late', 'Half Day'].includes(a.status) &&
      a.clockIn && a.clockIn !== '--' && !(Array.isArray(a.sessions) && a.sessions.length
        ? a.sessions[a.sessions.length - 1].clockOutAt || a.sessions[a.sessions.length - 1].clockOut
        : a.clockOutAt || a.clockOut)
    );
  };

  const markAttendanceRecord = ({ 
    employeeId, 
    employeeName, 
    date, 
    status, 
    clockIn, 
    clockInAt,
    clockOut, 
    clockOutAt,
    workHours,
    workMinutes,
    overtimeHours,
    isHalfDay,
    baseStatus,
    selfieUrl,
    selfieSource,
    verifiedSelfie,
    latitude,
    longitude,
    locationAddress,
    geoAddress,
    isLate,
    locationAccuracy,
    verifiedAt,
    sessions
  }) => {
    const now = new Date();
    const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const targetDate = date || localToday;
    const finalSelfie = selfieUrl || verifiedSelfie || '';
    const finalLat = latitude !== undefined ? latitude : null;
    const finalLng = longitude !== undefined ? longitude : null;
    const finalAddress = locationAddress || geoAddress || '';
    const isNonWorkingStatus = status === 'Absent' || status === 'On Leave';
    const finalClockIn = clockIn || (isNonWorkingStatus ? '--' : now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));

    // Store punch in localStorage for Once-Per-Day persistence: attendance_${userId}_${todayDate}
    const targetEmpId = employeeId || currentUser?.id || currentUser?.empCode || 'emp-101';
    const punchPayload = {
      punchedIn: !isNonWorkingStatus && !(clockOut || clockOutAt),
      time: finalClockIn,
      clockOut: clockOut || '',
      clockOutAt: clockOutAt || '',
      photo: finalSelfie,
      selfieSource: selfieSource || '',
      lat: finalLat,
      lng: finalLng,
      address: finalAddress,
      date: targetDate,
      employeeId: targetEmpId,
      employeeName: employeeName || currentUser?.name || 'Staff Member',
      clockInAt: clockInAt || (isNonWorkingStatus ? '' : now.toISOString()),
      verifiedAt: verifiedAt || new Date().toISOString()
    };

    if (targetEmpId) {
      try {
        localStorage.setItem(`attendance_${targetEmpId}_${targetDate}`, JSON.stringify(punchPayload));
      } catch (e) {}
    }
    if (currentUser?.id) {
      try {
        localStorage.setItem(`attendance_${currentUser.id}_${targetDate}`, JSON.stringify(punchPayload));
      } catch (e) {}
    }
    if (currentUser?.empCode) {
      try {
        localStorage.setItem(`attendance_${currentUser.empCode}_${targetDate}`, JSON.stringify(punchPayload));
      } catch (e) {}
    }
    if (currentUser?.username) {
      try {
        localStorage.setItem(`attendance_${currentUser.username}_${targetDate}`, JSON.stringify(punchPayload));
      } catch (e) {}
    }

    setAttendance(prev => {
      const idx = prev.findIndex(a => 
        (a.employeeId === targetEmpId || a.employeeId === currentUser?.id || a.employeeId === currentUser?.empCode) && 
        a.date === targetDate
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          status: status || updated[idx].status,
          clockIn: clockIn !== undefined ? clockIn : updated[idx].clockIn,
          clockInAt: clockInAt || (isNonWorkingStatus ? '' : updated[idx].clockInAt),
          clockOut: clockOut !== undefined ? clockOut : updated[idx].clockOut,
          clockOutAt: clockOutAt !== undefined ? clockOutAt : updated[idx].clockOutAt,
          workHours: workHours !== undefined ? Number(workHours) : updated[idx].workHours,
          workMinutes: workMinutes !== undefined ? Number(workMinutes) : updated[idx].workMinutes,
          overtimeHours: overtimeHours !== undefined ? Number(overtimeHours) : updated[idx].overtimeHours,
          isHalfDay: isHalfDay !== undefined ? Boolean(isHalfDay) : updated[idx].isHalfDay,
          baseStatus: baseStatus || updated[idx].baseStatus,
          sessions: Array.isArray(sessions) ? sessions : updated[idx].sessions,
          selfieUrl: finalSelfie || updated[idx].selfieUrl,
          selfieSource: selfieSource || updated[idx].selfieSource || '',
          latitude: latitude !== undefined ? finalLat : updated[idx].latitude,
          longitude: longitude !== undefined ? finalLng : updated[idx].longitude,
          locationAddress: locationAddress !== undefined || geoAddress !== undefined ? finalAddress : updated[idx].locationAddress,
          locationAccuracy: locationAccuracy !== undefined ? locationAccuracy : updated[idx].locationAccuracy,
          isLate: isLate !== undefined ? isLate : status === 'Late' ? true : status === 'Present' ? false : updated[idx].isLate,
          verifiedAt: verifiedAt || updated[idx].verifiedAt
        };
        return updated;
      } else {
        const emp = employees.find(e => e.id === targetEmpId || e.employeeId === targetEmpId || e.empCode === targetEmpId) || currentUser;
        const newRecord = {
          id: `att-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          employeeId: targetEmpId,
          employeeName: employeeName || emp?.name || 'Staff Member',
          date: targetDate,
          clockIn: finalClockIn,
          clockInAt: clockInAt || (isNonWorkingStatus ? '' : now.toISOString()),
          clockOut: clockOut || '',
          clockOutAt: clockOutAt || '',
          status: status || 'Present',
          workHours: workHours !== undefined ? Number(workHours) : (status === 'Present' ? 8.5 : status === 'Half Day' ? 4.0 : 0),
          workMinutes: workMinutes !== undefined ? Number(workMinutes) : 0,
          overtimeHours: overtimeHours !== undefined ? Number(overtimeHours) : 0,
          isHalfDay: Boolean(isHalfDay),
          baseStatus: baseStatus || status || 'Present',
          sessions: Array.isArray(sessions) ? sessions : [],
          selfieUrl: finalSelfie,
          selfieSource: selfieSource || '',
          latitude: finalLat,
          longitude: finalLng,
          locationAddress: finalAddress,
          locationAccuracy: locationAccuracy ?? null,
          isLate: isLate !== undefined ? !!isLate : status === 'Late',
          verifiedAt: verifiedAt || new Date().toISOString()
        };
        return [newRecord, ...prev];
      }
    });

    const currentUserIds = [currentUser?.id, currentUser?.empCode, currentUser?.employeeId].filter(Boolean).map(String);
    if (targetDate === getLocalDateString() && currentUserIds.includes(String(targetEmpId))) {
      setDailyPunchStatus({
        userId: String(currentUser.id),
        date: targetDate,
        hasAttendance: Boolean(status) || (!isNonWorkingStatus && Boolean(finalClockIn && finalClockIn !== '--')),
        hasActivePunch: !isNonWorkingStatus && Boolean(finalClockIn && finalClockIn !== '--') && !(clockOut || clockOutAt)
      });
    }
  };

  // --- Authentication & Session Interception ---
  const login = async (usernameInput, password) => {
    const result = await authService.login(usernameInput, password);
    if (!result?.success || !result.user) return result || { success: false, message: 'Login failed.' };
    setCurrentUser(result.user);
    authService.setStoredUser(result.user);
    setDailyPunchStatus({
      userId: String(result.user.id),
      date: getLocalDateString(),
      hasAttendance: Boolean(result.hasAttendanceToday ?? result.hasPunchedToday),
      hasActivePunch: Boolean(result.hasActivePunch ?? result.hasPunchedToday)
    });
    showToast({ title: `Welcome, ${result.user.name}!`, message: `Role: ${result.user.role} · Department: ${result.user.department || 'Operations'}.`, type: 'success' });
    return result;
  };

  const logout = () => {
    setCurrentUser(null);
    setDailyPunchStatus(null);
    authService.setStoredUser(null);
    try {
      sessionStorage.clear();
    } catch (e) {
      // ignore
    }
    showToast({
      title: 'Logged Out',
      message: 'You have safely signed out of Harix Tech Solutions CRM.',
      type: 'info'
    });
  };

  const hasAuthoritativePunchStatus = Boolean(
    currentUser && dailyPunchStatus?.userId === String(currentUser.id) && dailyPunchStatus.date === todayStr
  );
  const isDailyPunchStatusReady = !currentUser || hasAuthoritativePunchStatus;
  const hasCheckedInToday = Boolean(currentUser && (
    hasAuthoritativePunchStatus
      ? dailyPunchStatus.hasActivePunch
      : checkUserPunchedInForDate(currentUser, todayStr)
  ));
  const hasAttendanceToday = Boolean(currentUser && hasAuthoritativePunchStatus && dailyPunchStatus.hasAttendance);

  const addLeaveRequest = async (leaveData) => {
    const result = await apiClient.post('/leaves', leaveData);
    if (!result?.success || !result.data) {
      showToast({ title: 'Leave request was not saved', message: result?.message || 'Could not save the request to MySQL.', type: 'error' });
      return result;
    }
    setLeaveRequests(previous => [result.data, ...previous.filter(leave => leave.id !== result.data.id)]);
    return result;
  };

  const updateLeaveStatus = async (id, status) => {
    const result = await apiClient.put(`/leaves/${encodeURIComponent(id)}/status`, { status });
    if (!result?.success || !result.data) {
      showToast({ title: 'Leave decision was not saved', message: result?.message || 'Could not update this request in MySQL.', type: 'error' });
      return result;
    }
    setLeaveRequests(previous => previous.map(leave => leave.id === id ? result.data : leave));
    return result;
  };

  const approveLeave = (id) => updateLeaveStatus(id, 'Approved');
  const rejectLeave = (id) => updateLeaveStatus(id, 'Rejected');
  const requestLeave = (leaveData) => addLeaveRequest(leaveData);
  const deleteLeaveRequest = async (id) => {
    const result = await apiClient.delete(`/leaves/${encodeURIComponent(id)}`);
    if (!result?.success) {
      showToast({ title: 'Leave record was not deleted', message: result?.message || 'Could not delete this record from MySQL.', type: 'error' });
      return result;
    }
    setLeaveRequests(previous => previous.filter(leave => leave.id !== id));
    return result;
  };

  // --- AMC Contracts Methods ---
  const addAMCContract = async (amcData) => {
    const customer = customers.find(item => item.id === amcData.customerId || item.customerId === amcData.customerId || item.companyName === amcData.companyName);
    if (!customer) {
      showToast({ title: 'AMC not saved', message: 'Choose a client that already exists in the Client Directory.', type: 'error' });
      return null;
    }
    const result = await apiClient.post('/amc', {
      ...amcData,
      customer,
      productName: amcData.productName || amcData.product,
      amcAmount: amcData.amcAmount ?? amcData.annualAmount ?? amcData.contractAmount
    });
    if (!result?.success || !result.data) {
      showToast({ title: 'AMC not saved', message: result?.message || 'The contract could not be saved to MySQL.', type: 'error' });
      return null;
    }
    setAmcContracts(previous => [result.data, ...previous.filter(contract => contract.id !== result.data.id)]);
    return result.data;
  };

  const renewAMCContract = async (id, newEndDate, newAmount) => {
    const result = await apiClient.put(`/amc/${encodeURIComponent(id)}/renew`, { newEndDate, newAmount });
    if (!result?.success || !result.data) {
      showToast({ title: 'AMC renewal failed', message: result?.message || 'The renewal could not be saved to MySQL.', type: 'error' });
      return null;
    }
    setAmcContracts(previous => previous.map(contract => contract.id === id ? result.data : contract));
    return result.data;
  };

  const addAMCServiceLog = async (contractId, log) => {
    const result = await apiClient.post(`/amc/${encodeURIComponent(contractId)}/service-logs`, log);
    if (!result?.success || !result.data) {
      showToast({ title: 'Service log not saved', message: result?.message || 'The service visit could not be saved to MySQL.', type: 'error' });
      return null;
    }
    setAmcContracts(previous => previous.map(contract => contract.id === contractId || contract.contractNo === contractId ? {
      ...contract,
      completedVisitsCount: (Number(contract.completedVisitsCount) || 0) + 1,
      serviceLogs: [result.data, ...(Array.isArray(contract.serviceLogs) ? contract.serviceLogs : [])]
    } : contract));
    return result.data;
  };

  const collectAMCContractPayment = async (contractId, amount) => {
    const result = await apiClient.post(`/amc/${encodeURIComponent(contractId)}/collect`, { amount });
    if (!result?.success || !result.data) {
      showToast({ title: 'AMC payment not saved', message: result?.message || 'Could not update the AMC balance in MySQL.', type: 'error' });
      return null;
    }
    setAmcContracts(previous => previous.map(contract => contract.id === contractId ? result.data : contract));
    return result.data;
  };

  // --- Quotations & Invoices ---
  const addQuotation = (quoteData) => {
    const newQuoteNo = quoteData.quoteNo || `QTE-2026-${String(quotations.length + 1).padStart(3, '0')}`;
    const subtotal = (quoteData.items || []).reduce((sum, it) => sum + ((it.qty || 1) * (it.rate || 0)), 0);
    const taxRate = quoteData.taxRate || 18;
    const taxAmount = (subtotal * taxRate) / 100;
    const totalAmount = subtotal + taxAmount;

    const newQuote = {
      id: `qt-${Date.now()}`,
      quoteNo: newQuoteNo,
      date: quoteData.date || new Date().toISOString().split('T')[0],
      validUntil: quoteData.validUntil || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      enquiryNo: quoteData.enquiryNo || '',
      companyName: quoteData.companyName,
      clientName: quoteData.clientName,
      phone: quoteData.phone || '',
      email: quoteData.email || '',
      items: quoteData.items || [],
      subtotal,
      taxRate,
      taxAmount,
      totalAmount,
      notes: quoteData.notes || '1 Year complimentary warranty & support included.',
      paymentTerms: quoteData.paymentTerms || '50% Advance, 50% on Deployment',
      status: quoteData.status || 'Sent'
    };
    setQuotations(prev => [newQuote, ...prev]);
    return newQuote;
  };

  const addInvoice = (invData) => {
    const newInvNo = invData.invoiceNo || `INV-2026-${String(invoices.length + 1).padStart(3, '0')}`;
    const subtotal = (invData.items || []).reduce((sum, it) => sum + ((it.qty || 1) * (it.rate || 0)), 0);
    const taxableAmount = (invData.items || []).reduce((sum, item) => sum + (item.taxable === false ? 0 : ((item.qty || 1) * (item.rate || 0))), 0);
    const taxRate = Number(invData.taxRate ?? 18);
    const state = invData.state || 'Tamil Nadu';
    const isInterState = invData.isInterState ?? (state.toLowerCase() !== String(settings.state || 'Tamil Nadu').toLowerCase());
    const isGst = invData.isGst !== false;
    const cgstAmount = isGst && !isInterState ? Math.round(taxableAmount * 0.09) : 0;
    const sgstAmount = cgstAmount;
    const igstAmount = isGst && isInterState ? Math.round(taxableAmount * 0.18) : 0;
    const taxAmount = cgstAmount + sgstAmount + igstAmount;
    const totalAmount = subtotal + taxAmount;

    const newInv = {
    ...invData,
      id: `inv-${Date.now()}`,
      invoiceNo: newInvNo,
      date: invData.date || new Date().toISOString().split('T')[0],
      dueDate: invData.dueDate || new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      companyName: invData.companyName,
      clientName: invData.clientName,
      phone: invData.phone || '',
      email: invData.email || '',
      gstin: invData.gstin || '',
      items: invData.items || [],
      subtotal,
      taxableAmount,
      taxRate,
      isGst,
      isInterState,
      cgstAmount,
      sgstAmount,
      igstAmount,
      taxAmount,
      totalAmount,
      paidAmount: Number(invData.paidAmount) || 0,
      dueAmount: totalAmount - (Number(invData.paidAmount) || 0),
      status: (Number(invData.paidAmount) || 0) >= totalAmount ? 'Paid' : (Number(invData.paidAmount) > 0 ? 'Partially Paid' : 'Unpaid')
    };
    setInvoices(prev => [newInv, ...prev]);
    return newInv;
  };

  // --- Payment Receipt Generation ---
  const recordPaymentReceipt = (receiptData) => {
    const amount = Number(receiptData.amount);
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const receiptCustomer = customers.find(c =>
      String(c.id) === String(receiptData.customerId)
      || String(c.customerId) === String(receiptData.customerId)
      || c.companyName === receiptData.companyName
    ) || receiptData.customerRecord || null;
    if (!receiptCustomer) {
      showToast({ title: 'Receipt not saved', message: 'The selected customer could not be found. Refresh the customer list and try again.', type: 'error' });
      return null;
    }
    const invoiceOutstanding = Math.max(0, Number(receiptData.invoiceOutstanding ?? receiptCustomer?.pendingOutstanding) || 0);
    const amcOutstanding = Math.max(0, Number(receiptData.amcOutstanding ?? receiptCustomer?.amcDueAmount) || 0);
    const previousBalance = Math.max(0, Number(receiptData.previousBalance ?? invoiceOutstanding + amcOutstanding) || 0);
    const category = String(receiptData.settlementCategory || 'Invoice + AMC Dues');
    const normalizedCategory = category.toLowerCase();
    const hasExplicitAllocation = ['appliedToInvoice', 'appliedToAmc', 'advanceAmount'].some(key => receiptData[key] !== undefined);

    let appliedToInvoice = 0;
    let appliedToAmc = 0;
    let advanceAmount = 0;
    if (hasExplicitAllocation) {
      appliedToInvoice = Math.max(0, Number(receiptData.appliedToInvoice) || 0);
      appliedToAmc = Math.max(0, Number(receiptData.appliedToAmc) || 0);
      advanceAmount = Math.max(0, Number(receiptData.advanceAmount) || 0);
    } else if (normalizedCategory.includes('advance')) {
      advanceAmount = amount;
    } else if (normalizedCategory.includes('amc')) {
      appliedToAmc = amount;
    } else if (normalizedCategory.includes('partial') || normalizedCategory.includes('part-payment')) {
      appliedToInvoice = amount;
    } else {
      appliedToInvoice = Math.min(invoiceOutstanding, amount);
      appliedToAmc = Math.min(amcOutstanding, amount - appliedToInvoice);
    }

    const allocatedAmount = appliedToInvoice + appliedToAmc + advanceAmount;
    if (
      Math.abs(allocatedAmount - amount) > 0.01
      || appliedToInvoice > invoiceOutstanding + 0.01
      || appliedToAmc > amcOutstanding + 0.01
      || appliedToInvoice + appliedToAmc > previousBalance + 0.01
    ) {
      showToast({ title: 'Receipt not saved', message: 'Payment allocation is greater than the available invoice or AMC balance. Check the amounts and try again.', type: 'error' });
      return null;
    }

    const newReceiptNo = receiptData.receiptNo || `REC-${new Date().getFullYear()}-${Date.now().toString().slice(-8)}`;
    const remainingBalance = Math.max(0, previousBalance - appliedToInvoice - appliedToAmc);
    const newReceipt = {
      id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      receiptNo: newReceiptNo,
      date: receiptData.date || new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      customerId: receiptData.customerId,
      customerName: receiptData.customerName,
      companyName: receiptData.companyName,
      phone: receiptCustomer.phone || '',
      email: receiptCustomer.email || '',
      amount,
      invoiceOutstanding,
      amcOutstanding,
      invoiceBalanceAfter: Math.max(0, invoiceOutstanding - appliedToInvoice),
      amcBalanceAfter: Math.max(0, amcOutstanding - appliedToAmc),
      advanceBalanceBefore: Math.max(0, Number(receiptCustomer.advanceBalance) || 0),
      advanceBalanceAfter: Math.max(0, Number(receiptCustomer.advanceBalance) || 0) + advanceAmount,
      appliedToInvoice,
      appliedToAmc,
      advanceAmount,
      previousBalance,
      remainingBalance,
      mode: receiptData.mode || 'Bank Transfer / NEFT',
      referenceNo: receiptData.referenceNo || '',
      settlementCategory: category,
      notes: receiptData.notes || '',
      receivedBy: currentUser?.name || 'System'
    };

    setReceipts(prev => [newReceipt, ...prev]);
    if (appliedToInvoice > 0) {
      const linkedInvoices = invoices
        .filter(invoice => String(invoice.clientId) === String(receiptCustomer.id)
          || String(invoice.customerId) === String(receiptCustomer.customerId)
          || (invoice.companyName && invoice.companyName === receiptCustomer.companyName))
        .sort((a, b) => String(a.dueDate || a.date || '').localeCompare(String(b.dueDate || b.date || '')));
      let remainingToApply = appliedToInvoice;
      const updatedInvoices = new Map();
      for (const invoice of linkedInvoices) {
        if (remainingToApply <= 0) break;
        const due = Math.max(0, Number(invoice.dueAmount ?? (Number(invoice.totalAmount || 0) - Number(invoice.paidAmount || 0))) || 0);
        const applied = Math.min(due, remainingToApply);
        if (applied <= 0) continue;
        const dueAmount = Math.max(0, due - applied);
        updatedInvoices.set(invoice.id, {
          ...invoice,
          paidAmount: (Number(invoice.paidAmount) || 0) + applied,
          dueAmount,
          status: dueAmount === 0 ? 'Paid' : 'Partially Paid'
        });
        remainingToApply -= applied;
      }
      if (updatedInvoices.size) setInvoices(prev => prev.map(invoice => updatedInvoices.get(invoice.id) || invoice));
    }
    setCustomers(prev => prev.map(c => {
      if (String(c.id) !== String(receiptData.customerId) && String(c.customerId) !== String(receiptData.customerId) && c.companyName !== receiptData.companyName) return c;
      return {
        ...c,
        pendingOutstanding: Math.max(0, (Number(receiptData.invoiceOutstanding ?? c.pendingOutstanding) || 0) - appliedToInvoice),
        amcDueAmount: Math.max(0, (Number(receiptData.amcOutstanding ?? c.amcDueAmount) || 0) - appliedToAmc),
        advanceBalance: Math.max(0, Number(c.advanceBalance) || 0) + advanceAmount
      };
    }));

    const bankLedger = ledgers.find(l => l.group === 'Bank Accounts') || ledgers[1];
    const debtorLedger = ledgers.find(l => l.name?.includes(receiptData.companyName)) || ledgers.find(l => l.group === 'Sundry Debtors') || ledgers[0];
    if (bankLedger && debtorLedger) {
      addVoucher({
        voucherType: 'Receipt',
        date: newReceipt.date,
        debitLedgerId: bankLedger.id,
        debitLedgerName: bankLedger.name,
        creditLedgerId: debtorLedger.id,
        creditLedgerName: debtorLedger.name,
        amount,
        referenceNo: receiptData.referenceNo || newReceiptNo,
        narration: `Payment receipt generated for ${receiptData.companyName} (${category})`
      });
    }

    return newReceipt;
  };

  const collectInvoicePayment = ({ invoiceIds = [], customerId, previousBalance, amount, mode, referenceNo }) => {
    const customer = customers.find(client => client.id === customerId || client.customerId === customerId);
    if (!customer) return null;
    const selectedInvoices = invoices
      .filter(invoice => invoiceIds.includes(invoice.id) && (invoice.clientId === customer.id || invoice.customerId === customer.customerId || invoice.companyName === customer.companyName))
      .sort((a, b) => String(a.dueDate || a.date || '').localeCompare(String(b.dueDate || b.date || '')));
    const { totalDue: payableBalance, invoiceDue, amcDue } = getCustomerBalance(customer, invoices, receipts);
    const balanceBeforePayment = Math.max(0, Number(previousBalance) || payableBalance);
    const paymentAmount = Number(amount);
    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0 || paymentAmount > balanceBeforePayment || paymentAmount > payableBalance) return null;

    const balanceAfterPayment = Math.max(0, balanceBeforePayment - paymentAmount);
    const invoiceReference = selectedInvoices.map(invoice => invoice.invoiceNo).filter(Boolean).join(', ') || `BAL-${customer.customerId}`;
    const receipt = recordPaymentReceipt({
      customerId: customer.id,
      customerName: customer.name,
      companyName: customer.companyName,
      amount: paymentAmount,
      invoiceOutstanding: invoiceDue,
      amcOutstanding: amcDue,
      previousBalance: balanceBeforePayment,
      mode,
      referenceNo,
      settlementCategory: `Part-payment for ${invoiceReference}`,
      notes: `Previous balance ₹${balanceBeforePayment.toLocaleString('en-IN')}; remaining balance ₹${balanceAfterPayment.toLocaleString('en-IN')}.`
    });

    return {
      invoice: { invoiceNo: invoiceReference },
      receipt,
      previousBalance: balanceBeforePayment,
      amountReceived: paymentAmount,
      remainingBalance: balanceAfterPayment
    };
  };

  // --- Tasks Methods ---
  const addTask = async taskData => {
    const result = await apiClient.post('/tasks', taskData);
    if (!result?.success || !result.data) {
      showToast({ title: 'Task not saved', message: result?.message || 'Task could not be saved to MySQL.', type: 'error' });
      return null;
    }
    setTasks(previous => [result.data, ...previous.filter(task => task.id !== result.data.id)]);
    showToast({ title: 'Task saved', message: `${result.data.taskNo} was saved to the database.`, type: 'success' });
    return result.data;
  };

  const updateTaskStatus = async (id, status) => {
    const result = await apiClient.put(`/tasks/${encodeURIComponent(id)}`, { status });
    if (!result?.success || !result.data) {
      showToast({ title: 'Task status not saved', message: result?.message || 'The status change could not be saved to MySQL.', type: 'error' });
      return false;
    }
    setTasks(previous => previous.map(task => task.id === id ? result.data : task));
    return true;
  };

  // --- Follow Ups ---
  const addFollowUp = (fupData) => {
    const newFup = {
      id: `fup-${globalThis.crypto?.randomUUID?.() || Date.now()}`,
      enquiryNo: fupData.enquiryNo || '',
      companyName: String(fupData.companyName || '').trim(),
      clientName: String(fupData.clientName || fupData.customerName || '').trim(),
      phone: String(fupData.phone || '').trim(),
      date: fupData.nextFollowUpDate || fupData.date || getLocalDateString(),
      nextFollowUpDate: fupData.nextFollowUpDate || fupData.date || getLocalDateString(),
      time: fupData.time || '11:00 AM',
      mode: fupData.mode || 'Phone Call',
      assignedToName: String(fupData.assignedToName || '').trim(),
      status: 'Pending',
      remarks: String(fupData.remarks || '').trim()
    };
    setFollowUps(prev => [newFup, ...prev]);
  };

  const updateFollowUpStatus = (id, status) => {
    setFollowUps(prev => prev.map(f => f.id === id ? { ...f, status } : f));
  };

  // Settings update
  const updateSettings = (newSettings) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  };

  const saveSettings = async (newSettings) => {
    if (!currentUser?.id || appDataLoadedForUser !== currentUser.id) {
      return { success: false, message: 'Database data is still loading. Please try again shortly.' };
    }
    const nextSettings = normalizeCompanySettings({ ...settings, ...newSettings });
    setSettings(nextSettings);
    const snapshot = { customers, ledgers, vouchers, attendance, settings: nextSettings, quotations, invoices, receipts, followUps, leadSources, industries, departments };
    const pendingSave = appDataWriteQueue.current.catch(() => undefined).then(() => apiClient.put('/app-data', { data: snapshot }));
    appDataWriteQueue.current = pendingSave;
    try {
      const result = await pendingSave;
      if (!result?.success) return { success: false, message: result?.message || 'Settings could not be saved to the database.' };
      appDataSaveFailed.current = false;
      return { success: true };
    } catch (error) {
      return { success: false, message: error?.message || 'Settings could not be saved to the database.' };
    }
  };

  return (
    <AppContext.Provider value={{
      activeTab,
      setActiveTab,
      activeSubTab,
      setActiveSubTab,
      navigateTo,
      currentUser,
      appDataLoadedForUser,
      appDataLoadErrorForUser,
      settings,
      updateSettings,
      saveSettings,

      // Master references & dynamic setters
      productMasters,
      softwareTypes,
      softwareGroups,
      addSoftwareType,
      deleteSoftwareType,
      deleteSoftwareGroup,
      addProductMaster,
      updateProductMaster,
      deleteProductMaster,
      productList: products,
      products,
      catalogProducts,
      refreshCatalogProducts,
      addProduct,
      removeProduct,
      leadSourcesList: leadSources,
      leadSources,
      addLeadSource,
      removeLeadSource,
      industriesList: industries,
      industries,
      addIndustry,
      removeIndustry,
      departmentsList: departments,
      departments,
      ledgerGroups,

      // Data collections & actions
      enquiries,
      addEnquiry,
      updateEnquiry,
      deleteEnquiry,
      convertEnquiryToClient,
      addEnquiryInteraction,
      addInteraction: addEnquiryInteraction,
      updateLeadStatus,
      updateClientContactInfo,

      customers,
      addCustomer,
      updateCustomer,
      deleteCustomer,

      ledgers,
      addLedger,
      vouchers,
      addVoucher,

      employees,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      attendance,
      refreshAttendance,
      clockInEmployee,
      clockOutEmployee,
      punchOutEmployee,
      markAttendance: markAttendanceRecord,
      markAttendanceRecord,
      hasCheckedInToday,
      hasAttendanceToday,
      isDailyPunchStatusReady,
      checkUserPunchedInForDate,
      login,
      logout,
      leaveRequests,
      leaveRequestsLoading,
      refreshLeaveRequests,
      leaves: leaveRequests,
      addLeaveRequest,
      updateLeaveStatus,
      approveLeave,
      rejectLeave,
      requestLeave,
      deleteLeaveRequest,

      amcContracts,
      addAMCContract,
      renewAMCContract,
      addAMCServiceLog,
      collectAMCContractPayment,

      quotations,
      addQuotation,

      invoices,
      addInvoice,
      collectInvoicePayment,

      receipts,
      paymentReceipts: receipts,
      recordPaymentReceipt,

      tasks,
      taskOptions,
      addTask,
      updateTaskStatus,

      followUps,
      addFollowUp,
      updateFollowUpStatus,

      // Meta & WhatsApp Integrations
      addInboundMetaLead,
      sendWhatsAppCloudMessage,

      // Toast Notifications
      toast,
      showToast,
      hideToast
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
