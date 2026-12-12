import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Layers, 
  PlusCircle, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  Search, 
  X,
  Users,
  Building2,
  Calendar,
  Filter,
  CheckSquare,
  ArrowRight
} from 'lucide-react';

const localDateInput = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const isTaskOverdue = task => {
  const dueDate = String(task.deadline || task.dueDate || '').slice(0, 10);
  return task.status !== 'Completed' && /^\d{4}-\d{2}-\d{2}$/.test(dueDate) && dueDate < localDateInput();
};

export const TasksView = () => {
  const { 
    tasks = [], 
    addTask, 
    updateTaskStatus, 
    taskOptions = { employees: [], clients: [] },
    currentUser,
    activeSubTab,
    navigateTo 
  } = useApp();

  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeEmployees = Array.isArray(taskOptions?.employees) ? taskOptions.employees : [];
  const safeCustomers = Array.isArray(taskOptions?.clients) ? taskOptions.clients : [];

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [clientFilter, setClientFilter] = useState('ALL');
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState('');

  // New Task Form
  const [newTaskForm, setNewTaskForm] = useState({
    clientId: safeCustomers[0]?.id || '',
    title: '',
    assignedToId: safeEmployees[0]?.id || currentUser?.id || '',
    dueDate: localDateInput(new Date(Date.now() + 7 * 86400000)),
    priority: 'High',
    category: 'Feature Development',
    estimatedHours: '',
    remarks: '',
    status: 'Open'
  });

  useEffect(() => {
    setNewTaskForm(previous => ({
      ...previous,
      clientId: previous.clientId || safeCustomers[0]?.id || '',
      assignedToId: previous.assignedToId || safeEmployees.find(employee => employee.id === currentUser?.id)?.id || safeEmployees[0]?.id || currentUser?.id || ''
    }));
  }, [safeCustomers, safeEmployees, currentUser?.id]);

  const handleOpenNewTask = () => {
    setNewTaskForm({
      clientId: safeCustomers[0]?.id || '',
      title: '',
      assignedToId: safeEmployees.find(employee => employee.id === currentUser?.id)?.id || safeEmployees[0]?.id || currentUser?.id || '',
      dueDate: localDateInput(new Date(Date.now() + 7 * 86400000)),
      priority: 'High',
      category: 'Feature Development',
      estimatedHours: '',
      remarks: '',
      status: 'Open'
    });
    setIsNewTaskOpen(true);
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (isSaving || !newTaskForm.clientId || !newTaskForm.assignedToId) return;
    setIsSaving(true);
    try {
      const created = await addTask({
        title: newTaskForm.title.trim(),
        relatedClientId: newTaskForm.clientId,
        assignedToId: newTaskForm.assignedToId,
        deadline: newTaskForm.dueDate,
        priority: newTaskForm.priority,
        category: newTaskForm.category,
        estimatedHours: newTaskForm.estimatedHours === '' ? 0 : Number(newTaskForm.estimatedHours),
        description: newTaskForm.remarks.trim(),
        status: newTaskForm.status
      });
      if (created) setIsNewTaskOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    setUpdatingTaskId(taskId);
    try { await updateTaskStatus(taskId, newStatus); }
    finally { setUpdatingTaskId(''); }
  };

  const filteredTasks = safeTasks.filter(t => {
    const clientName = t.clientName || t.companyName || '';
    const matchesSearch = 
      (t.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.taskNo || t.taskId || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.assignedToName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.remarks || t.description || '').toLowerCase().includes(searchTerm.toLowerCase());

    let matchesStatus = statusFilter === 'ALL' || t.status === statusFilter || (statusFilter === 'Delayed' && isTaskOverdue(t));
    if (activeSubTab === 'tasks-in-progress') {
      matchesStatus = matchesStatus && (t.status === 'In Progress' || t.status === 'Open');
    } else if (activeSubTab === 'tasks-delayed') {
      matchesStatus = matchesStatus && (t.status === 'Delayed' || isTaskOverdue(t));
    }

    const matchesClient = clientFilter === 'ALL' || String(t.relatedClientId || t.clientId || '') === clientFilter;

    return matchesSearch && matchesStatus && matchesClient;
  });

  const openTasksCount = safeTasks.filter(t => t.status === 'Open').length;
  const inProgressCount = safeTasks.filter(t => t.status === 'In Progress').length;
  const completedCount = safeTasks.filter(t => t.status === 'Completed').length;

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center space-x-2 text-blue-700 text-xs font-semibold uppercase tracking-wider">
            {/* <CheckSquare className="h-4 w-4 text-orange-500" /> */}
            <span>Task Entry & Technical Sprint Management</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Task Entry Module</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Log technical deliverables linked directly to registered clients, assign staff members, and track real-time resolution.
          </p>
        </div>

        <button
          onClick={handleOpenNewTask}
          className="inline-flex flex-shrink-0 items-center space-x-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-700/15"
        >
          <PlusCircle className="w-4 h-4" />
          <span>New Task Entry</span>
        </button>
      </div>

      {/* CRM palette KPI summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Tasks */}
        <div 
          onClick={() => setStatusFilter('ALL')}
          className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-600">Total Tasks</span>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
              Sprint Backlog
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tracking-tight text-[#0a2552]">
              {(safeTasks.length || 0).toLocaleString('en-IN')} Tasks
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              <span>Open Backlog:</span>
              <span className="font-semibold text-slate-800">{(openTasksCount || 0)} Ready</span>
            </div>
          </div>
        </div>

        {/* Card 2: In-Progress */}
        <div 
          onClick={() => setStatusFilter('In Progress')}
          className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm transition-all hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-600">In-Progress Tasks</span>
            <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-700">
              Active Sprint
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tracking-tight text-[#0a2552]">
              {(inProgressCount || 0).toLocaleString('en-IN')} Working
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              <span>Sprint Stage:</span>
              <span className="font-semibold text-slate-800">Under Active Development</span>
            </div>
          </div>
        </div>

        {/* Card 3: Completed */}
        <div 
          onClick={() => setStatusFilter('Completed')}
          className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-600">Completed Sprints</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              Delivered
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tracking-tight text-[#0a2552]">
              {(completedCount || 0).toLocaleString('en-IN')} Done
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              <span>Delivery Status:</span>
              <span className="font-semibold text-slate-800">QA Tested & Deployed</span>
            </div>
          </div>
        </div>

        {/* Card 4: Overdue Tasks */}
        <div 
          onClick={() => setStatusFilter('Delayed')}
          className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm transition-all hover:-translate-y-0.5 hover:border-rose-200 hover:shadow-md"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-600">Overdue / Delayed Tasks</span>
            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
              SLA Risk
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tracking-tight text-[#0a2552]">
              {(safeTasks.filter(t => t.status === 'Delayed' || isTaskOverdue(t)).length || 0).toLocaleString('en-IN')} Overdue
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              <span>Action:</span>
              <span className="font-semibold text-slate-800">Escalation Required</span>
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by title, client, staff or remarks..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none"
          />
        </div>

        <div className="flex items-center space-x-2 w-full md:w-auto flex-wrap">
          {/* Client Filter Dropdown */}
          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none"
          >
            <option value="ALL">All Clients ({safeCustomers.length})</option>
            {safeCustomers.map(c => (
              <option key={c.id} value={c.id}>{c.companyName}</option>
            ))}
          </select>

          {/* Status Filter Dropdown */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Delayed">Delayed</option>
          </select>
        </div>
      </div>

      {/* Tasks Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="p-3.5">Task ID</th>
                <th className="p-3.5">Client Name (Registered)</th>
                <th className="p-3.5">Task Title & Remarks</th>
                <th className="p-3.5">Assigned To (Staff)</th>
                <th className="p-3.5">Due Date</th>
                <th className="p-3.5 text-center">Priority</th>
                <th className="p-3.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredTasks.length > 0 ? (
                filteredTasks.map((task) => {
                  const matchedClient = safeCustomers.find(c => String(c.id) === String(task.relatedClientId || task.clientId))
                    || safeCustomers.find(c => c.companyName === (task.clientName || task.companyName));
                  const clientName = task.clientName || task.companyName || matchedClient?.companyName || '—';

                  return (
                    <tr key={task.id} className="hover:bg-slate-50/80 transition">
                      <td className="p-3.5 font-mono font-bold text-indigo-600">
                        {task.taskNo || task.taskId || '—'}
                      </td>

                      <td className="p-3.5">
                        <div className="font-bold text-slate-900 text-xs flex items-center space-x-1.5">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>{clientName}</span>
                        </div>
                        {matchedClient && (
                          <div className="text-[10px] text-blue-600 font-mono mt-0.5">
                            {matchedClient.customerId}
                          </div>
                        )}
                      </td>

                      <td className="p-3.5 max-w-xs">
                        <div className="font-bold text-slate-900 text-xs">{task.title}</div>
                        {(task.remarks || task.description) && (
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                            {task.remarks || task.description}
                          </p>
                        )}
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {[task.category, Number(task.estimatedHours) > 0 ? `${task.estimatedHours} hrs estimated` : ''].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </td>

                      <td className="p-3.5">
                        <div className="font-semibold text-slate-800">{task.assignedToName || 'Unassigned'}</div>
                        <div className="text-[10px] text-slate-400">Technical Staff</div>
                      </td>

                      <td className="p-3.5">
                        <div className="flex items-center space-x-1 font-medium text-slate-700">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{task.dueDate || task.deadline || '—'}</span>
                        </div>
                      </td>

                      <td className="p-3.5 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          task.priority === 'Urgent' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                          task.priority === 'High' ? 'bg-amber-100 text-amber-800' :
                          task.priority === 'Medium' ? 'bg-blue-100 text-blue-800' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {task.priority || 'Medium'}
                        </span>
                      </td>

                      <td className="p-3.5 text-center">
                        <select
                          value={task.status || 'Open'}
                          onChange={(e) => handleStatusChange(task.id, e.target.value)}
                          disabled={updatingTaskId === task.id}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border outline-none cursor-pointer ${
                            task.status === 'Completed' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' :
                            task.status === 'In Progress' ? 'bg-amber-50 text-amber-800 border-amber-300' :
                            task.status === 'Delayed' ? 'bg-rose-50 text-rose-800 border-rose-300' :
                            'bg-blue-50 text-blue-800 border-blue-300'
                          }`}
                        >
                          <option value="Open">Open</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                          <option value="Delayed">Delayed</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-slate-400">
                    No sprint tasks found matching the filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Task Creation Modal */}
      {isNewTaskOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="bg-gradient-to-r from-indigo-700 to-blue-800 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <CheckSquare className="w-5 h-5" />
                <h3 className="font-bold text-base">New Technical Task Entry</h3>
              </div>
              <button onClick={() => setIsNewTaskOpen(false)} className="text-white/80 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Field 1: Client Name Dropdown linked directly to registered clients */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Registered Client Name * (Linked to Client Directory)
                </label>
                <div className="relative">
                  <select
                    value={newTaskForm.clientId}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, clientId: e.target.value })}
                    required
                    disabled={!safeCustomers.length}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-900 focus:border-indigo-500 outline-none"
                  >
                    {safeCustomers.length > 0 ? (
                      safeCustomers.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.companyName} ({c.customerId} • {c.branches || 1} Branches)
                        </option>
                      ))
                    ) : (
                      <option value="">No registered clients available</option>
                    )}
                  </select>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Only accounts converted and registered in the Client Directory appear in this list.
                </p>
              </div>

              {/* Field 2: Task Title */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Task Title *</label>
                <input
                  type="text"
                  value={newTaskForm.title}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, title: e.target.value })}
                  required
                  placeholder="e.g. Implement HL7 PACS Imaging Gateway & DICOM Sync"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-indigo-500 outline-none"
                />
              </div>

              {/* Field 3: Assigned To (Staff) & Due Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned To (Staff) *</label>
                  <select
                    value={newTaskForm.assignedToId}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, assignedToId: e.target.value })}
                    required
                    disabled={!safeEmployees.length}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-indigo-500 outline-none"
                  >
                    {safeEmployees.map(emp => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.designation || 'Staff'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Due Date *</label>
                  <input
                    type="date"
                    value={newTaskForm.dueDate}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, dueDate: e.target.value })}
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              {/* Field 4: Priority & Status (Open / In Progress / Completed) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={newTaskForm.priority}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, priority: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-indigo-500 outline-none"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status *</label>
                  <select
                    value={newTaskForm.status}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, status: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-indigo-700 focus:border-indigo-500 outline-none"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Task Category *</label>
                  <select
                    value={newTaskForm.category}
                    onChange={e => setNewTaskForm({ ...newTaskForm, category: e.target.value })}
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-indigo-500 outline-none"
                  >
                    <option>Bug Fix</option>
                    <option>Feature Development</option>
                    <option>Server / Deployment</option>
                    <option>Client Support</option>
                    <option>AMC Maintenance</option>
                    <option>Code Review</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Estimated Hours</label>
                  <input
                    type="number"
                    min="0"
                    max="999.99"
                    step="0.25"
                    value={newTaskForm.estimatedHours}
                    onChange={e => setNewTaskForm({ ...newTaskForm, estimatedHours: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              {/* Field 5: Task Remarks */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Task Remarks / Technical Details</label>
                <textarea
                  value={newTaskForm.remarks}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, remarks: e.target.value })}
                  rows={3}
                  placeholder="Technical API specs, database table schema changes, sprint deliverables..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsNewTaskOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !safeCustomers.length || !safeEmployees.length}
                  className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-md shadow-indigo-600/20 transition"
                >
                  {isSaving ? 'Saving to database…' : 'Record Sprint Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
