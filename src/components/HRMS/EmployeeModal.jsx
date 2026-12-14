import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { ACCESS_SCREENS, SUB_SCREENS_BY_MODULE, defaultScreensForRole } from '../../utils/accessControl';
import { 
  X, 
  UserPlus, 
  Lock, 
  Image as ImageIcon, 
  DollarSign, 
  Check, 
  CheckSquare, 
  Square,
  Calendar,
  Building,
  AlertCircle,
  ChevronDown,
  ChevronRight
} from 'lucide-react';

const allScreens = ACCESS_SCREENS;

const sampleAvatars = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150'
];

// Keep the resulting Base64 data URL below MySQL's 64 KiB TEXT column limit.
const MAX_AVATAR_BYTES = 44 * 1024;

const getNextStaffId = (employees = []) => {
  const usedIds = new Set(employees.map((employee) =>
    String(employee.empCode || employee.employeeId || employee.staffId || '').trim().toUpperCase()
  ));
  let number = 1;
  while (usedIds.has(`HTS-EMP-${String(number).padStart(2, '0')}`)) number += 1;
  return `HTS-EMP-${String(number).padStart(2, '0')}`;
};

const resizeAvatarImage = (file) => new Promise((resolve, reject) => {
  const image = new Image();
  const objectUrl = URL.createObjectURL(file);
  image.onload = () => {
    URL.revokeObjectURL(objectUrl);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) return reject(new Error('Could not process this image.'));
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const encode = (quality) => canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('Could not process this image.'));
      if (blob.size <= MAX_AVATAR_BYTES || quality <= 0.4) {
        if (blob.size > MAX_AVATAR_BYTES) return reject(new Error('Please choose a smaller image file.'));
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read this image.'));
        reader.readAsDataURL(blob);
        return;
      }
      encode(quality - 0.1);
    }, 'image/webp', quality);

    encode(0.85);
  };
  image.onerror = () => {
    URL.revokeObjectURL(objectUrl);
    reject(new Error('Please choose a valid image file.'));
  };
  image.src = objectUrl;
});

export const EmployeeModal = ({ isOpen, onClose, employee }) => {
  const { addEmployee, updateEmployee, employees = [] } = useApp();
  const avatarFileRef = useRef(null);
  const [saveSuccess, setSaveSuccess] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [expandedPermissionModules, setExpandedPermissionModules] = useState({});

  const [formData, setFormData] = useState({
    staffId: '',
    name: '',
    phone: '',
    email: '',
    avatar: sampleAvatars[0],
    designation: 'Associate Software Engineer',
    department: 'Engineering',
    role: 'Tech',
    dateOfJoining: new Date().toISOString().split('T')[0],
    basicSalary: '',
    incentives: '0',
    deductions: '0',
    username: '',
    password: '',
    loginFromTime: '09:30',
    loginToTime: '18:00',
    permissions: defaultScreensForRole('Tech'),
    status: 'Active'
  });

  useEffect(() => {
    if (employee) {
      const employeePermissions = Array.isArray(employee.permissions) ? employee.permissions : defaultScreensForRole(employee.role || 'Tech');
      setExpandedPermissionModules(Object.fromEntries(Object.entries(SUB_SCREENS_BY_MODULE).map(([moduleId, sections]) => [moduleId, !employeePermissions.includes(moduleId) && sections.some(section => employeePermissions.includes(section.id))])));
      setFormData({
        staffId: employee.empCode || employee.employeeId || employee.id,
        name: employee.name || '',
        phone: employee.phone || '',
        email: employee.email || '',
        avatar: employee.avatar || sampleAvatars[0],
        designation: employee.designation || 'Software Engineer',
        department: employee.department || 'Engineering',
        role: employee.role || 'Tech',
        dateOfJoining: employee.joinDate || employee.dateOfJoining || new Date().toISOString().split('T')[0],
        basicSalary: String(employee.basicSalary ?? employee.salary ?? ''),
        incentives: String(employee.incentives ?? 0),
        deductions: String(employee.deductions ?? 0),
        username: employee.username || `${employee.name?.toLowerCase().split(' ')[0] || 'staff'}.user`,
        password: '',
        loginFromTime: employee.loginFromTime || employee.shiftStart?.replace(/[^0-9:]/g, '') || '09:30',
        loginToTime: employee.loginToTime || employee.shiftEnd?.replace(/[^0-9:]/g, '') || '18:00',
        permissions: employeePermissions,
        status: employee.status || 'Active'
      });
    } else {
      setExpandedPermissionModules({});
      const nextId = getNextStaffId(employees);
      setFormData({
        staffId: nextId,
        name: '',
        phone: '',
        email: '',
        avatar: sampleAvatars[Math.floor(Math.random() * sampleAvatars.length)],
        designation: 'Associate Software Engineer',
        department: 'Engineering',
        role: 'Tech',
        dateOfJoining: new Date().toISOString().split('T')[0],
        basicSalary: '',
        incentives: '0',
        deductions: '0',
        username: '',
        password: '',
        loginFromTime: '09:30',
        loginToTime: '18:00',
        permissions: defaultScreensForRole('Tech'),
        status: 'Active'
      });
    }
  }, [employee, isOpen, employees.length]);

  if (!isOpen) return null;

  const updateFormField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setFieldErrors(prev => ({ ...prev, [field]: '' }));
    setSaveError('');
  };

  const fieldClass = (field) => `w-full px-3 py-2 rounded-xl border outline-none transition ${
    fieldErrors[field]
      ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
      : 'border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
  }`;

  const togglePermission = (screenId) => {
    const moduleId = Object.keys(SUB_SCREENS_BY_MODULE).find(id => id === screenId || SUB_SCREENS_BY_MODULE[id].some(section => section.id === screenId));
    const moduleSections = SUB_SCREENS_BY_MODULE[moduleId] || [];
    if (moduleSections.length && screenId !== moduleId) setExpandedPermissionModules(prev => ({ ...prev, [moduleId]: true }));
    setFormData(prev => {
      if (moduleSections.length && screenId === moduleId) {
        const grantsAllSections = prev.permissions.includes(moduleId);
        return {
          ...prev,
          permissions: grantsAllSections
            ? prev.permissions.filter(permission => permission !== moduleId && !moduleSections.some(section => section.id === permission))
            : [...prev.permissions.filter(permission => !moduleSections.some(section => section.id === permission)), moduleId]
        };
      }
      if (moduleSections.some(section => section.id === screenId) && prev.permissions.includes(moduleId)) {
        return {
          ...prev,
          permissions: [
            ...prev.permissions.filter(permission => permission !== moduleId),
            ...moduleSections.map(section => section.id).filter(id => id !== screenId)
          ]
        };
      }
      const exists = prev.permissions.includes(screenId);
      return {
        ...prev,
        permissions: exists 
          ? prev.permissions.filter(p => p !== screenId)
          : [...prev.permissions, screenId]
      };
    });
  };

  const handleSelectAllPermissions = () => {
    setExpandedPermissionModules({});
    setFormData(prev => ({ ...prev, permissions: allScreens.map(s => s.id) }));
  };

  const handleDeselectAllPermissions = () => {
    setExpandedPermissionModules({});
    setFormData(prev => ({
      ...prev,
      permissions: []
    }));
  };

  const handleAvatarFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Choose an image file such as JPG, PNG, or WebP.');
      return;
    }
    try {
      const avatar = await resizeAvatarImage(file);
      setFormData(prev => ({ ...prev, avatar }));
    } catch (error) {
      alert(error.message || 'Could not upload this image.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    const name = formData.name.trim();
    const phone = formData.phone.trim();
    const email = formData.email.trim();
    const username = formData.username.trim();

    if (!name) errors.name = 'Enter the staff memberâ€™s full name.';
    else if (name.length > 128) errors.name = 'Name must be 128 characters or fewer.';
    if (!phone) errors.phone = 'Enter a phone number.';
    else if (phone.length > 32) errors.phone = 'Phone number must be 32 characters or fewer.';
    if (!email) errors.email = 'Enter an email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Enter a valid email address.';
    else if (email.length > 128) errors.email = 'Email must be 128 characters or fewer.';
    if (!formData.staffId.trim()) errors.staffId = 'Staff ID could not be generated. Close and reopen this form.';
    if (!username) errors.username = 'Enter a login username.';
    else if (username.length > 64) errors.username = 'Username must be 64 characters or fewer.';
    if (!employee && !formData.password) errors.password = 'Set a password for this staff login.';
    else if (formData.password && formData.password.length < 8) errors.password = 'Password must be at least 8 characters.';

    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setSaveError('');
      return;
    }

    const payload = {
      ...formData,
      empCode: formData.staffId,
      employeeId: formData.staffId,
      shiftStart: formData.loginFromTime || '09:30',
      shiftEnd: formData.loginToTime || '18:00',
      basicSalary: Number(formData.basicSalary) || 0,
      salary: Number(formData.basicSalary) || 0,
      incentives: Number(formData.incentives) || 0,
      deductions: Number(formData.deductions) || 0,
      role: formData.role
    };

    setIsSaving(true);
    setSaveError('');
    try {
      if (employee) {
        await updateEmployee(employee.id, payload);
        setSaveSuccess({ title: 'Staff profile updated', message: `${formData.name}â€™s profile and access settings are saved.`, action: 'Profile updated' });
      } else {
        await addEmployee(payload);
        setSaveSuccess({ title: 'Staff member created', message: `${formData.name} has been added to the staff directory.`, action: formData.staffId });
      }
    } catch (error) {
      setSaveError(error?.message || 'Could not save employee to MySQL.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-[#0a2552] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <UserPlus className="w-5 h-5 text-[#f39a0d]" />
            <div>
              <h3 className="font-bold text-base">
                {employee ? `Edit Staff Profile (${formData.staffId})` : 'Register Staff Profile & Access Controls'}
              </h3>
              <p className="text-[11px] text-blue-100">Profile, RBAC screen permissions & login window configuration</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

    <form noValidate onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Section 1: Staff Profile Details */}
          <div>
            <span className="text-[11px] font-bold text-[#1768ff] uppercase tracking-wider flex items-center space-x-1.5 mb-2.5">
              <span>1. Staff Profile & Demographics</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Staff ID (Auto-Generated)</label>
                <input
                  type="text"
                  value={formData.staffId}
                  readOnly
                  aria-invalid={!!fieldErrors.staffId}
                  className={`w-full px-3 py-2 rounded-xl border bg-slate-100 font-mono font-bold text-[#1768bc] outline-none ${fieldErrors.staffId ? 'border-rose-400' : 'border-slate-200'}`}
                />
                {fieldErrors.staffId && <p className="mt-1 text-[10px] font-medium text-rose-600">{fieldErrors.staffId}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setFormData(prev => ({
                      ...prev,
                      name,
                      username: prev.username || `${name.toLowerCase().replace(/[^a-z]/g, '')}.staff`
                    }));
                    setFieldErrors(prev => ({ ...prev, name: '', username: '' }));
                  }}
                  required
                  maxLength={128}
                  aria-invalid={!!fieldErrors.name}
                  aria-describedby={fieldErrors.name ? 'staff-name-error' : undefined}
                  placeholder="e.g. Ramesh Shankar"
                  className={fieldClass('name')}
                />
                {fieldErrors.name && <p id="staff-name-error" className="mt-1 text-[10px] font-medium text-rose-600">{fieldErrors.name}</p>}
              </div>
            </div>

            {/* Profile Image Upload & Avatar Picker */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 mb-3 space-y-2">
              <label className="block font-semibold text-slate-800">Profile Image / Avatar Picker</label>
                <div className="">
                <img
                  src={formData.avatar || sampleAvatars[0]}
                  alt="Profile Preview"
                  className="w-12 h-12 rounded-full object-cover border-2 border-blue-200 shadow-sm"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => avatarFileRef.current?.click()}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#1768bc] transition hover:border-blue-400 hover:bg-blue-50"
                    >
                      Choose Image from Device
                    </button>
                    <span className="text-[10px] text-slate-500">JPG, PNG, or WebP Â· saved with staff profile</span>
                  </div>
                  <input
                    ref={avatarFileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFile}
                    className="hidden"
                  />
                  <input
                    type="url"
                    value={formData.avatar}
                    onChange={(e) => setFormData({ ...formData, avatar: e.target.value })}
                    placeholder="Enter image URL or select from presets..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] text-slate-600 font-medium">Quick Pick:</span>
                    {sampleAvatars.map((av, idx) => (
                      <img
                        key={idx}
                        src={av}
                        onClick={() => setFormData({ ...formData, avatar: av })}
                        alt="preset"
                        className={`w-6 h-6 rounded-full cursor-pointer hover:scale-110 transition border ${formData.avatar === av ? 'ring-2 ring-blue-600' : 'opacity-70'}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone / Mobile *</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => updateFormField('phone', e.target.value)}
                  required
                  maxLength={32}
                  aria-invalid={!!fieldErrors.phone}
                  aria-describedby={fieldErrors.phone ? 'staff-phone-error' : undefined}
                  placeholder="+91 98401 22334"
                  className={fieldClass('phone')}
                />
                {fieldErrors.phone && <p id="staff-phone-error" className="mt-1 text-[10px] font-medium text-rose-600">{fieldErrors.phone}</p>}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => updateFormField('email', e.target.value)}
                  required
                  maxLength={128}
                  aria-invalid={!!fieldErrors.email}
                  aria-describedby={fieldErrors.email ? 'staff-email-error' : undefined}
                  placeholder="ramesh@harixtech.com"
                  className={fieldClass('email')}
                />
                {fieldErrors.email && <p id="staff-email-error" className="mt-1 text-[10px] font-medium text-rose-600">{fieldErrors.email}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white outline-none text-xs"
                >
                  <option value="Engineering">Engineering</option>
                  <option value="Sales & Marketing">Sales & Marketing</option>
                  <option value="Customer Support">Customer Support</option>
                  <option value="Finance & HR">Finance & HR</option>
                  <option value="Management">Management</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">System Role</label>
                <select
                  value={formData.role}
                  onChange={(e) => {
                    const permissions = defaultScreensForRole(e.target.value);
                    setFormData({ ...formData, role: e.target.value, permissions });
                    setExpandedPermissionModules(Object.fromEntries(Object.entries(SUB_SCREENS_BY_MODULE).map(([moduleId, sections]) => [moduleId, !permissions.includes(moduleId) && sections.some(section => permissions.includes(section.id))])));
                  }}
                  className="w-full px-2.5 py-2 rounded-xl border border-blue-200 bg-blue-50 font-bold text-[#0a2552] outline-none text-xs focus:border-blue-500"
                >
                  <option value="Superadmin (MD)">Superadmin (MD)</option>
                  <option value="CEO">CEO</option>
                  <option value="Tech">Tech</option>
                  <option value="Sales">Sales</option>
                  <option value="Accountant">Accountant</option>
                  <option value="HR">HR</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  placeholder="e.g. Lead Engineer"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 outline-none text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date of Joining</label>
                <input
                  type="date"
                  value={formData.dateOfJoining}
                  onChange={(e) => setFormData({ ...formData, dateOfJoining: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 outline-none text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Monthly Basic Salary</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={formData.basicSalary}
                  onChange={(e) => setFormData({ ...formData, basicSalary: e.target.value })}
                  placeholder="Enter monthly salary"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-bold text-slate-900 outline-none text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Monthly Incentives</label>
                <input type="number" min="0" value={formData.incentives} onChange={e => setFormData({ ...formData, incentives: e.target.value })} className="w-full px-2.5 py-2 rounded-xl border border-slate-300 outline-none text-xs" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Monthly Other Deductions</label>
                <input type="number" min="0" value={formData.deductions} onChange={e => setFormData({ ...formData, deductions: e.target.value })} className="w-full px-2.5 py-2 rounded-xl border border-slate-300 outline-none text-xs" />
              </div>
            </div>
          </div>

          {/* Section 2: Role-Based Screen Access (RBAC Matrix) */}
          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-[#1768ff] uppercase tracking-wider flex items-center space-x-1.5">
                <span>2. Role-Based Screen Access (RBAC Matrix)</span>
              </span>
              <div className="flex items-center space-x-2 text-[11px]">
                <button
                  type="button"
                  onClick={handleSelectAllPermissions}
                  className="text-[#1768bc] hover:text-[#0a2552] font-semibold"
                >
                  Select All
                </button>
                <span>â€¢</span>
                <button
                  type="button"
                  onClick={handleDeselectAllPermissions}
                  className="text-slate-400 hover:text-slate-600 font-semibold"
                >
                  Deselect All
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 mb-3">
              Select a module for full access, or choose only the pages this staff member needs.
            </p>

            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {allScreens.map((screen) => {
                const isChecked = formData.permissions.includes(screen.id);
                const sections = SUB_SCREENS_BY_MODULE[screen.id] || [];
                const hasSelectedSections = sections.some(section => formData.permissions.includes(section.id));
                const expanded = Boolean(expandedPermissionModules[screen.id]);
                if (!sections.length) return (
                  <label key={screen.id} onClick={() => togglePermission(screen.id)} className={`flex min-h-[68px] cursor-pointer select-none items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition ${isChecked ? 'border-blue-300 bg-blue-50 text-[#0a2552]' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-100'}`}>
                    <input type="checkbox" checked={isChecked} onChange={() => {}} className="rounded text-blue-600 focus:ring-blue-500" />
                    <span>{screen.label}</span>
                  </label>
                );
                return (
                  <React.Fragment key={screen.id}>
                    <div className={`flex min-h-[68px] min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-3 transition ${isChecked ? 'border-blue-300 bg-blue-50 text-[#0a2552]' : hasSelectedSections ? 'border-orange-200 bg-orange-50/60 text-slate-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-100'}`}>
                        <label onClick={() => togglePermission(screen.id)} className="flex min-w-0 cursor-pointer select-none items-center gap-2 text-sm font-semibold">
                          <input type="checkbox" checked={isChecked} onChange={() => {}} className="h-4 w-4 shrink-0 rounded text-blue-600 focus:ring-blue-500" />
                          <span className="break-words">{screen.label}</span>
                        </label>
                        <button type="button" onClick={() => setExpandedPermissionModules(prev => ({ ...prev, [screen.id]: !expanded }))} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#1768bc] hover:bg-blue-100 hover:text-blue-800" aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} ${screen.label} pages`}>
                          Pages{expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                    {expanded && <div className="col-span-1 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white/70 p-3 sm:col-span-2 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-3">
                      {sections.map(section => {
                        const checked = isChecked || formData.permissions.includes(section.id);
                        return <label key={section.id} onClick={() => togglePermission(section.id)} className={`flex cursor-pointer select-none items-center gap-2 rounded-xl border p-2 text-xs transition ${checked ? 'border-blue-300 bg-blue-50 font-bold text-[#0a2552]' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'}`}>
                          <input type="checkbox" checked={checked} onChange={() => {}} className="rounded text-blue-600 focus:ring-blue-500" />
                          <span>{section.label}</span>
                        </label>;
                      })}
                    </div>}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Section 3: Login Control & Timing Window */}
          <div className="pt-3 border-t border-slate-100">
            <span className="text-[11px] font-bold text-[#1768ff] uppercase tracking-wider flex items-center space-x-1.5 mb-2.5">
              <span>3. Login Control & Allowed Timing Window</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Username *</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => updateFormField('username', e.target.value)}
                  required
                  maxLength={64}
                  aria-invalid={!!fieldErrors.username}
                  aria-describedby={fieldErrors.username ? 'staff-username-error' : undefined}
                  placeholder="ramesh.dev"
                  className={`${fieldClass('username')} font-mono text-[#0a2552]`}
                />
                {fieldErrors.username && <p id="staff-username-error" className="mt-1 text-[10px] font-medium text-rose-600">{fieldErrors.username}</p>}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password *</label>
                <input
                  value={formData.password}
                  onChange={(e) => updateFormField('password', e.target.value)}
                  type="password"
                  required={!employee}
                  autoComplete="new-password"
                  aria-invalid={!!fieldErrors.password}
                  aria-describedby={fieldErrors.password ? 'staff-password-error' : 'staff-password-hint'}
                  placeholder={employee ? 'Leave blank to keep current password' : 'Set a login password (8+ characters)'}
                  className={`${fieldClass('password')} font-mono`}
                />
                {fieldErrors.password
                  ? <p id="staff-password-error" className="mt-1 text-[10px] font-medium text-rose-600">{fieldErrors.password}</p>
                  : <p id="staff-password-hint" className="mt-1 text-[10px] text-slate-500">{employee ? 'Leave blank to keep the current password.' : 'Use at least 8 characters.'}</p>}
              </div>
            </div>

            <div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200/80 space-y-2">
              <div className="flex items-center space-x-1.5 text-amber-900 font-bold text-xs">
                <span>Allowed Login Timing Window (From Time â€” To Time)</span>
              </div>
              <p className="text-[10px] text-amber-700">
                Staff can only authenticate and access CRM screens during this authorized business window.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block font-semibold text-amber-900 mb-1 text-[11px]">From Time</label>
                  <input
                    type="time"
                    value={formData.loginFromTime}
                    onChange={(e) => setFormData({ ...formData, loginFromTime: e.target.value })}
                    required
                    className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white font-mono font-bold text-amber-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-amber-900 mb-1 text-[11px]">To Time</label>
                  <input
                    type="time"
                    value={formData.loginToTime}
                    onChange={(e) => setFormData({ ...formData, loginToTime: e.target.value })}
                    required
                    className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white font-mono font-bold text-amber-900 outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2 font-bold text-white bg-[#1768bc] hover:bg-[#0a2552] disabled:cursor-wait disabled:opacity-60 rounded-xl shadow-sm transition"
            >
              {isSaving ? 'Savingâ€¦' : employee ? 'Save Staff Settings' : 'Create Staff Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
    {saveError && (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm animate-in fade-in duration-200" role="alertdialog" aria-modal="true" aria-labelledby="staff-save-error-title">
        <div className="w-full max-w-md overflow-hidden rounded-3xl border border-rose-100 bg-white shadow-2xl">
          <div className="bg-rose-700 px-6 py-5 text-white">
            <div className="">
              <div className="rounded-2xl border border-white/20 bg-white/15 p-3"><AlertCircle className="h-7 w-7" /></div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-rose-100">HRMS Â· Staff Directory</p>
                <h3 id="staff-save-error-title" className="mt-1 text-lg font-bold">Staff profile wasnâ€™t saved</h3>
              </div>
            </div>
          </div>
          <div className="p-6">
            <p className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800">{saveError}</p>
            <button type="button" onClick={() => setSaveError('')} className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-700">Review Details</button>
          </div>
        </div>
      </div>
    )}
    {saveSuccess && (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm animate-in fade-in duration-200" role="dialog" aria-modal="true" aria-labelledby="staff-save-success-title">
        <div className="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-2xl">
          <div className="bg-emerald-700 px-6 py-5 text-white">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-100">HRMS | Staff Directory</p>
              <h3 id="staff-save-success-title" className="mt-1 text-lg font-bold">{saveSuccess.title}</h3>
            </div>
          </div>
          <div className="p-6 text-center">
            <p className="text-sm text-slate-600">{saveSuccess.message}</p>
            <div className="mx-auto mt-4 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-mono text-xs font-bold text-emerald-800">
              {saveSuccess.action}
            </div>
            <button
              type="button"
              onClick={() => { setSaveSuccess(null); onClose(); }}
              className="mt-6 w-full rounded-xl bg-[#1768bc] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#12579f]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
};
