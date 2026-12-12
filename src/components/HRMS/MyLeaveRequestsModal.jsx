import React, { useEffect, useState } from 'react';
import { CalendarDays, PlusCircle, X } from 'lucide-react';
import { apiClient } from '../../services/api';
import { useApp } from '../../context/AppContext';

const todayInIndia = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const part = type => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

const emptyForm = () => ({ leaveType: 'Casual Leave', fromDate: todayInIndia(), toDate: todayInIndia(), reason: '' });

export const MyLeaveRequestsModal = ({ isOpen, onClose }) => {
  const { currentUser, showToast } = useApp();
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setLoading(true);
    apiClient.get('/leaves', { scope: 'mine' }).then(result => {
      if (!active) return;
      if (result?.success && Array.isArray(result.data)) setRequests(result.data);
      else showToast?.({ title: 'Could not load your leave requests', message: result?.message || 'Please try again.', type: 'error' });
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isOpen, currentUser?.id]);

  const submit = async event => {
    event.preventDefault();
    if (saving) return;
    if (!form.fromDate || !form.toDate || form.toDate < form.fromDate || !form.reason.trim()) {
      showToast?.({ title: 'Check leave details', message: 'Choose a valid date range and enter a reason.', type: 'error' });
      return;
    }
    setSaving(true);
    const result = await apiClient.post('/leaves', {
      leaveType: form.leaveType,
      fromDate: form.fromDate,
      toDate: form.toDate,
      startDate: form.fromDate,
      endDate: form.toDate,
      reason: form.reason.trim()
    });
    setSaving(false);
    if (!result?.success || !result.data) {
      showToast?.({ title: 'Leave request not saved', message: result?.message || 'Could not save the request.', type: 'error' });
      return;
    }
    setRequests(previous => [result.data, ...previous]);
    setForm(emptyForm());
    showToast?.({ title: 'Leave request submitted', message: 'Your request is waiting for HR approval.', type: 'success' });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" role="presentation">
      <section role="dialog" aria-modal="true" aria-labelledby="my-leave-title" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b-2 border-orange-400 bg-[#123b68] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <CalendarDays className="h-5 w-5 text-orange-300" />
            <div>
              <h2 id="my-leave-title" className="text-base font-bold">My Leave Requests</h2>
              <p className="text-[11px] text-blue-100">Apply for leave and track your request status</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Close my leave requests">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="grid min-h-0 gap-5 overflow-y-auto p-5 md:grid-cols-[1fr_1.15fr]">
          <form onSubmit={submit} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-bold text-[#102b59]">New Leave Request</h3>
            <div className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-slate-700">
              Applying employee: <strong>{currentUser?.name || 'You'}</strong>
            </div>
            <label className="block text-xs font-semibold text-slate-700">Leave type
              <select value={form.leaveType} onChange={event => setForm({ ...form, leaveType: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs">
                <option>Casual Leave</option><option>Sick Leave</option><option>Privilege Leave</option><option>Work From Home</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold text-slate-700">From
                <input type="date" required value={form.fromDate} onChange={event => setForm({ ...form, fromDate: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2 py-2.5 text-xs" />
              </label>
              <label className="block text-xs font-semibold text-slate-700">To
                <input type="date" required min={form.fromDate} value={form.toDate} onChange={event => setForm({ ...form, toDate: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2 py-2.5 text-xs" />
              </label>
            </div>
            <label className="block text-xs font-semibold text-slate-700">Reason
              <textarea required maxLength={5000} rows={3} value={form.reason} onChange={event => setForm({ ...form, reason: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs" placeholder="Reason for your leave" />
            </label>
            <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-60">
              <PlusCircle className="h-4 w-4" />{saving ? 'Submitting…' : 'Submit Request'}
            </button>
          </form>

          <div className="min-w-0">
            <h3 className="mb-3 text-sm font-bold text-[#102b59]">Your history</h3>
            {loading ? <p className="py-8 text-center text-xs text-slate-500">Loading your requests…</p> : requests.length ? (
              <div className="space-y-2">
                {requests.map(request => (
                  <article key={request.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-slate-800">{request.leaveType}</div>
                        <div className="mt-1 text-[11px] text-slate-500">{request.startDate} – {request.endDate} · {request.days} {request.days === 1 ? 'day' : 'days'}</div>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold ${request.status === 'Approved' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : request.status === 'Rejected' ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-amber-300 bg-amber-50 text-amber-700'}`}>{request.status}</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">{request.reason}</p>
                    {request.reviewNote && <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">HR note: {request.reviewNote}</p>}
                  </article>
                ))}
              </div>
            ) : <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500">You have not submitted any leave requests yet.</p>}
          </div>
        </div>
      </section>
    </div>
  );
};

export default MyLeaveRequestsModal;
