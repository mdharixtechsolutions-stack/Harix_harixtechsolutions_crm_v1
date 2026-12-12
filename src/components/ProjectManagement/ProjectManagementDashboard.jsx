import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  FolderKanban,
  ListChecks,
  Search,
  Target
} from 'lucide-react';

const localDateInput = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const milestoneIsOverdue = milestone => milestone.status !== 'Completed'
  && /^\d{4}-\d{2}-\d{2}$/.test(String(milestone.dueDate || ''))
  && milestone.dueDate < localDateInput();

const milestoneProgress = status => status === 'Completed' ? 100 : status === 'In Progress' ? 50 : 0;

const projectStatus = milestones => {
  if (milestones.length && milestones.every(milestone => milestone.status === 'Completed')) return 'Completed';
  if (milestones.some(milestone => milestone.status === 'Delayed' || milestoneIsOverdue(milestone))) return 'Delayed';
  if (milestones.some(milestone => milestone.status === 'In Progress')) return 'In Progress';
  return 'Open';
};

const formatDate = date => {
  if (!date) return '—';
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const statusClass = status => status === 'Completed'
  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
  : status === 'In Progress'
    ? 'border-blue-200 bg-blue-50 text-blue-700'
    : status === 'Delayed'
      ? 'border-rose-200 bg-rose-50 text-rose-700'
      : 'border-slate-200 bg-slate-50 text-slate-600';

export const ProjectManagementDashboard = () => {
  const { tasks = [], taskOptions = { employees: [], clients: [] }, updateTaskStatus, navigateTo } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedProjectId, setExpandedProjectId] = useState('');
  const [updatingTaskId, setUpdatingTaskId] = useState('');

  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const clients = Array.isArray(taskOptions?.clients) ? taskOptions.clients : [];

  // A project is a registered client with technical tasks. Each saved task is a milestone.
  // That keeps this view synchronized with the Tasks page and avoids a second fake data store.
  const projects = useMemo(() => {
    const clientById = new Map(clients.map(client => [String(client.id), client]));
    const grouped = new Map();

    safeTasks.forEach(task => {
      const clientId = String(task.relatedClientId || task.clientId || '');
      const client = clientById.get(clientId);
      const clientName = task.clientName || task.companyName || client?.companyName || 'Unlinked client';
      const key = clientId || `name:${clientName.toLowerCase()}`;
      if (!grouped.has(key)) {
        const products = Array.isArray(client?.activeProducts) ? client.activeProducts.filter(Boolean) : [];
        const title = client?.projectName || (products.length ? products.join(', ') : `${clientName} implementation`);
        grouped.set(key, {
          id: key,
          code: client?.customerId || clientId || 'UNLINKED',
          title,
          clientName,
          milestones: []
        });
      }
      grouped.get(key).milestones.push({
        ...task,
        dueDate: String(task.deadline || task.dueDate || '').slice(0, 10),
        status: task.status || 'Open'
      });
    });

    return [...grouped.values()].map(project => {
      const assignedNames = [...new Set(project.milestones.map(milestone => milestone.assignedToName).filter(Boolean))];
      const completion = project.milestones.length
        ? Math.round(project.milestones.reduce((sum, milestone) => sum + milestoneProgress(milestone.status), 0) / project.milestones.length)
        : 0;
      const targetDate = project.milestones.map(milestone => milestone.dueDate).filter(Boolean).sort().at(-1) || '';
      const currentMilestone = project.milestones.find(milestone => milestone.status === 'In Progress' || milestoneIsOverdue(milestone))
        || project.milestones.find(milestone => milestone.status !== 'Completed');
      return {
        ...project,
        leadEngineer: assignedNames.length === 1 ? assignedNames[0] : assignedNames.length ? `${assignedNames.length} assigned staff` : 'Unassigned',
        completion,
        targetDate,
        status: projectStatus(project.milestones),
        currentMilestone
      };
    }).sort((a, b) => a.clientName.localeCompare(b.clientName));
  }, [safeTasks, clients]);

  const allMilestones = projects.flatMap(project => project.milestones);
  const activeMilestones = allMilestones.filter(milestone => milestone.status === 'In Progress').length;
  const completedMilestones = allMilestones.filter(milestone => milestone.status === 'Completed').length;
  const overdueMilestones = allMilestones.filter(milestone => milestone.status === 'Delayed' || milestoneIsOverdue(milestone)).length;
  const portfolioProgress = allMilestones.length
    ? Math.round(allMilestones.reduce((sum, milestone) => sum + milestoneProgress(milestone.status), 0) / allMilestones.length)
    : 0;

  const filteredProjects = projects.filter(project => {
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch = !query || [project.title, project.code, project.clientName, project.leadEngineer, ...project.milestones.map(milestone => milestone.title)]
      .some(value => String(value || '').toLowerCase().includes(query));
    const matchesStatus = statusFilter === 'ALL' || project.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleMilestoneStatus = async (taskId, status) => {
    setUpdatingTaskId(taskId);
    try { await updateTaskStatus(taskId, status); }
    finally { setUpdatingTaskId(''); }
  };

  const statCards = [
    { label: 'Client Projects', value: projects.length, note: `${allMilestones.length} linked technical tasks`, icon: FolderKanban, color: 'text-blue-700', badge: 'bg-blue-50' },
    { label: 'Milestones In Progress', value: activeMilestones, note: 'Tasks currently being worked on', icon: Clock3, color: 'text-amber-700', badge: 'bg-amber-50' },
    { label: 'Milestones Completed', value: completedMilestones, note: 'Completed technical tasks', icon: CheckCircle2, color: 'text-emerald-700', badge: 'bg-emerald-50' },
    { label: 'Overdue Milestones', value: overdueMilestones, note: 'Past due and not completed', icon: AlertCircle, color: 'text-rose-700', badge: 'bg-rose-50' }
  ];

  return (
    <div className="w-full min-w-0 space-y-4 pb-8 text-slate-800">
      <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700">
             Project Delivery
          </p>
          <h1 className="text-xl font-bold text-slate-900">Projects & Milestones</h1>
          <p className="mt-1 text-sm text-slate-500">Client projects and milestone progress are calculated from saved Technical Tasks.</p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3">
          <Target className="h-5 w-5 text-blue-700" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-blue-700">Portfolio Progress</p>
            <p className="font-mono text-lg font-bold text-slate-900">{portfolioProgress}%</p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ label, value, note, icon: Icon, color, badge }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-600">{label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{value.toLocaleString('en-IN')}</p>
              </div>
              <div className={`rounded-xl p-2 ${badge}`}><Icon className={`h-4 w-4 ${color}`} /></div>
            </div>
            <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">{note}</p>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-lg">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={searchTerm}
            onChange={event => setSearchTerm(event.target.value)}
            placeholder="Search project, client, task, or assigned staff..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-blue-400 focus:bg-white"
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">{filteredProjects.length} of {projects.length} projects</span>
          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400"
          >
            <option value="ALL">All statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Delayed">Delayed</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="bg-[#fff7e8] text-xs font-bold uppercase tracking-wide text-[#102b59]">
              <tr className="border-b border-orange-200">
                <th className="px-4 py-3">Project / Client</th>
                <th className="px-4 py-3">Assigned Team</th>
                <th className="px-4 py-3 text-center">Milestones</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Target Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProjects.length ? filteredProjects.map(project => {
                const expanded = expandedProjectId === project.id;
                const completed = project.milestones.filter(milestone => milestone.status === 'Completed').length;
                const teamNames = [...new Set(project.milestones.map(milestone => milestone.assignedToName).filter(Boolean))];
                return (
                  <React.Fragment key={project.id}>
                    <tr className="transition hover:bg-blue-50/30">
                      <td className="px-4 py-4">
                        <p className="font-semibold text-slate-900">{project.title}</p>
                        <p className="mt-1 text-xs text-slate-500">{project.clientName} <span className="mx-1 text-slate-300">·</span> {project.code}</p>
                      </td>
                      <td className="px-4 py-4 text-slate-700">{teamNames.length ? teamNames.join(', ') : 'Unassigned'}</td>
                      <td className="px-4 py-4 text-center font-mono text-slate-700">{completed} / {project.milestones.length}</td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${project.completion}%` }} />
                          </div>
                          <span className="font-mono text-xs font-semibold text-slate-700">{project.completion}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">{formatDate(project.targetDate)}</td>
                      <td className="px-4 py-4"><span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusClass(project.status)}`}>{project.status}</span></td>
                      <td className="px-4 py-4 text-right">
                        <button
                          onClick={() => setExpandedProjectId(expanded ? '' : project.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                        >
                          {expanded ? 'Hide' : 'Milestones'} {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </button>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={7} className="px-4 py-4">
                          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-700">
                              <ListChecks className="h-4 w-4 text-blue-700" />
                              Milestones from Technical Tasks
                            </div>
                            <div className="divide-y divide-slate-100">
                              {project.milestones.map(milestone => (
                                <div key={milestone.id} className="grid grid-cols-1 items-center gap-3 px-4 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_130px_150px]">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-slate-900">{milestone.title}</p>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {milestone.taskNo || milestone.taskId || 'Task'}
                                      {milestone.category ? ` · ${milestone.category}` : ''}
                                      {milestone.priority ? ` · ${milestone.priority} priority` : ''}
                                    </p>
                                  </div>
                                  <div className="text-xs text-slate-600">{milestone.assignedToName || 'Unassigned'}</div>
                                  <div className="flex items-center gap-1.5 text-xs text-slate-600"><CalendarDays className="h-3.5 w-3.5 text-slate-400" />{formatDate(milestone.dueDate)}</div>
                                  <div className="flex items-center gap-2">
                                    <select
                                      value={milestone.status}
                                      disabled={updatingTaskId === milestone.id}
                                      onChange={event => handleMilestoneStatus(milestone.id, event.target.value)}
                                      className={`min-w-32 rounded-lg border px-2.5 py-2 text-xs font-semibold outline-none disabled:opacity-60 ${statusClass(milestone.status)}`}
                                    >
                                      <option value="Open">Open</option>
                                      <option value="In Progress">In Progress</option>
                                      <option value="Completed">Completed</option>
                                      <option value="Delayed">Delayed</option>
                                    </select>
                                    {milestoneIsOverdue(milestone) && milestone.status !== 'Delayed' && (
                                      <span className="text-[10px] font-semibold text-rose-600">Overdue</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              }) : (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center">
                    <FolderKanban className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-3 text-sm font-semibold text-slate-700">No project milestones found</p>
                    <p className="mt-1 text-xs text-slate-500">Create a Technical Task and link it to a registered client; it will appear here as a milestone.</p>
                    <button onClick={() => navigateTo('task', '')} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700">
                      Create Technical Task <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
