export const ACCESS_SCREENS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'master', label: 'Master' },
  { id: 'crm', label: 'CRM / Enquiries' },
  { id: 'client', label: 'Clients' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'pending', label: 'Pending List' },
  { id: 'amc', label: 'AMC' },
  { id: 'hrms', label: 'HRMS' },
  { id: 'reports', label: 'Reports' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'settings', label: 'Settings' }
];

export const HRMS_SUB_SCREENS = [
  { id: 'hrms-employees', label: 'Employee Profiles', route: 'hrms-master' },
  { id: 'hrms-attendance', label: 'Attendance', route: 'hrms-attendance' },
  { id: 'hrms-leaves', label: 'Leave Requests', route: 'hrms-leaves' },
  { id: 'hrms-payroll', label: 'Payroll', route: 'hrms-payroll' }
];

export const MODULE_SUB_SCREENS = {
  crm: [
    { id: 'crm-enquiries', label: 'Lead Directory', route: 'enquiry-view' },
    { id: 'crm-interactions', label: 'Interaction Feed', route: 'enquiry-feed' }
  ],
  client: [
    { id: 'client-active', label: 'Active Clients', route: 'client-active' }
  ],
  tasks: [
    { id: 'tasks-directory', label: 'Technical Tasks', route: 'task-directory' },
    { id: 'tasks-projects', label: 'Projects & Milestones', route: 'task-projects' },
    { id: 'tasks-logs', label: 'Developer Logs', route: 'tasks-in-progress' }
  ],
  pending: [
    { id: 'pending-actions', label: 'Action Items', route: 'pending-actions' },
    { id: 'pending-receivables', label: 'Receivables', route: 'pending-receivables' },
    { id: 'pending-tasks', label: 'Pending Tasks', route: 'pending-tasks' }
  ],
  amc: [
    { id: 'amc-active', label: 'Active Contracts', route: 'amc-active' },
    { id: 'amc-expiring', label: 'Expiring Contracts', route: 'amc-expiring' },
    { id: 'amc-logs', label: 'AMC Logs', route: 'amc-logs' }
  ],
  reports: [
    { id: 'reports-enquiry', label: 'Enquiry Reports', route: 'reports-enquiry' },
    { id: 'reports-client', label: 'Client Reports', route: 'reports-client' },
    { id: 'reports-pending', label: 'Pending Reports', route: 'reports-pending' },
    { id: 'reports-daily', label: 'Daily Reports', route: 'reports-daily' },
    { id: 'reports-summary', label: 'Summary Reports', route: 'reports-summary' },
    { id: 'reports-gst', label: 'GST Reports', route: 'reports-gst' }
  ],
  accounts: [
    { id: 'accounts-ledgers', label: 'Ledgers', route: 'accounts-ledgers' },
    { id: 'accounts-vouchers', label: 'Vouchers', route: 'accounts-vouchers' },
    { id: 'accounts-daybook', label: 'Day Book', route: 'accounts-daybook' },
    { id: 'accounts-cashbank', label: 'Cash & Bank', route: 'accounts-cashbank' },
    { id: 'accounts-trialbalance', label: 'Trial Balance', route: 'accounts-trialbalance' },
    { id: 'accounts-pnl', label: 'Profit & Loss', route: 'accounts-pnl' },
    { id: 'accounts-balancesheet', label: 'Balance Sheet', route: 'accounts-balancesheet' }
  ],
  settings: [
    { id: 'settings-profile', label: 'Company Profile', route: 'settings-profile' },
    { id: 'settings-tax', label: 'Tax Settings', route: 'settings-tax' },
    { id: 'settings-terms', label: 'Terms & Conditions', route: 'settings-terms' },
    { id: 'settings-whatsapp', label: 'WhatsApp Settings', route: 'settings-whatsapp' },
    { id: 'settings-backup', label: 'Backup & Restore', route: 'settings-backup' }
  ]
};

export const SUB_SCREENS_BY_MODULE = { ...MODULE_SUB_SCREENS, hrms: HRMS_SUB_SCREENS };

const roleScreens = {
  ceo: ['dashboard', 'reports', 'crm', 'client', 'accounts', 'hrms'],
  tech: ['dashboard', 'tasks', 'amc', 'pending'],
  developer: ['dashboard', 'tasks', 'amc', 'pending'],
  sales: ['dashboard', 'master', 'crm', 'client', 'reports'],
  accountant: ['dashboard', 'accounts', 'client', 'reports'],
  hr: ['dashboard', 'hrms', 'reports']
};

const aliases = {
  'task-entry': 'tasks', tasks: 'tasks', task: 'tasks', projects: 'tasks',
  'pending-list': 'pending', 'search-enquiry': 'crm', 'search-enquiries': 'crm',
  'search-customer': 'client', 'search-customers': 'client', 'search-customer-360': 'client',
  masters: 'master', clients: 'client', enquiry: 'crm', 'amc-list': 'amc'
};

const normalizeScreen = screenId => aliases[screenId] || screenId;
const moduleForSubScreen = screenId => Object.entries(SUB_SCREENS_BY_MODULE)
  .find(([, screens]) => screens.some(screen => screen.id === screenId))?.[0];
const subScreensForModule = moduleId => SUB_SCREENS_BY_MODULE[moduleId] || [];

export const isSuperAdmin = (user) => {
  const role = String(user?.role || '').toLowerCase();
  return ['superadmin', 'super admin', 'owner', 'director'].some(value => role.includes(value));
};

export const canManageHRMSLeaves = (user) => {
  if (isSuperAdmin(user)) return true;
  const role = String(user?.role || '').toLowerCase();
  return role.includes('admin') || role === 'hr' || role.includes(' hr ') || role.startsWith('hr ') || role.includes('human resource');
};

export const defaultScreensForRole = (roleName) => {
  const role = String(roleName || '').toLowerCase();
  if (role.includes('superadmin') || role.includes('super admin') || role.includes('owner') || role.includes('director') || role.includes('admin')) {
    return ACCESS_SCREENS.map(screen => screen.id);
  }
  const matchedRole = Object.keys(roleScreens).find(key => role.includes(key));
  return matchedRole ? [...roleScreens[matchedRole]] : ['dashboard'];
};

export const canAccessScreen = (user, screenId) => {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  if (screenId === 'role-access') return false;

  const screen = normalizeScreen(screenId);
  const parent = moduleForSubScreen(screen);
  const moduleScreens = subScreensForModule(screen);
  if (Array.isArray(user.permissions)) {
    const permissions = user.permissions.map(normalizeScreen);
    if (moduleScreens.length) return permissions.includes(screen) || moduleScreens.some(section => permissions.includes(section.id));
    if (parent) return permissions.includes(parent) || permissions.includes(screen);
    return permissions.includes(screen);
  }

  const role = String(user.role || '').toLowerCase();
  if (role.includes('admin')) return true;
  const matchedRole = Object.keys(roleScreens).find(key => role.includes(key));
  if (matchedRole) {
    const rolePermissions = roleScreens[matchedRole];
    if (moduleScreens.length) return rolePermissions.includes(screen) || moduleScreens.some(section => rolePermissions.includes(section.id));
    if (parent) return rolePermissions.includes(parent) || rolePermissions.includes(screen);
    return rolePermissions.includes(screen);
  }
  return false;
};

export const canAccessRoute = (user, tab, subTab = '') => {
  const moduleId = normalizeScreen(tab);
  if (!subTab) return canAccessScreen(user, moduleId);
  const section = subScreensForModule(moduleId).find(item => item.route === subTab);
  return section ? canAccessScreen(user, section.id) : canAccessScreen(user, moduleId);
};

export const defaultRouteForModule = (user, tab) => {
  const moduleId = normalizeScreen(tab);
  return subScreensForModule(moduleId).find(section => canAccessScreen(user, section.id))?.route || '';
};
