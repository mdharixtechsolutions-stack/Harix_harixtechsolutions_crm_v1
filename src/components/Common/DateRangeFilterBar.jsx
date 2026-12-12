import React from 'react';
import { Calendar, Download, FileText, Filter, RotateCcw } from 'lucide-react';
import { formatLocalDate } from '../../utils/exportUtils';

/**
 * Uniform Date Range Filter & Export Bar for Harix Tech Solutions CRM.
 * Provides:
 * - Quick presets: 'All Time', 'Today', 'This Week', 'This Month', 'Custom'
 * - From Date & To Date pickers
 * - Export CSV button
 * - Export PDF button
 */
export const DateRangeFilterBar = ({
  fromDate = '',
  toDate = '',
  preset = 'all', // 'all', 'today', 'week', 'month', 'custom'
  onPresetChange,
  onFromDateChange,
  onToDateChange,
  onReset,
  onExportCSV,
  onExportPDF,
  recordCount = 0,
  label = 'Date Filter',
  showPresets = true
}) => {
  const presets = [
    { id: 'all', label: 'All Time' },
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'This Week' },
    { id: 'month', label: 'This Month' },
    { id: 'custom', label: 'Custom Range' }
  ];

  const handlePresetClick = (presetId) => {
    const today = new Date();
    const todayStr = formatLocalDate(today);

    if (onPresetChange) onPresetChange(presetId);

    if (presetId === 'all') {
      if (onFromDateChange) onFromDateChange('');
      if (onToDateChange) onToDateChange('');
    } else if (presetId === 'today') {
      if (onFromDateChange) onFromDateChange(todayStr);
      if (onToDateChange) onToDateChange(todayStr);
    } else if (presetId === 'week') {
      const firstDay = new Date(today);
      firstDay.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1)); // Monday
      const firstDayStr = formatLocalDate(firstDay);
      if (onFromDateChange) onFromDateChange(firstDayStr);
      if (onToDateChange) onToDateChange(todayStr);
    } else if (presetId === 'month') {
      const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const firstDayStr = formatLocalDate(firstDayOfMonth);
      if (onFromDateChange) onFromDateChange(firstDayStr);
      if (onToDateChange) onToDateChange(todayStr);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm sm:p-4 2xl:grid 2xl:grid-cols-[minmax(0,1fr)_auto] 2xl:items-center 2xl:gap-4">
      {/* Left: Date Presets & Inputs */}
      <div className="flex min-w-0 flex-wrap items-center gap-2.5 2xl:flex-nowrap">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 2xl:flex-nowrap">
        <div className="flex items-center space-x-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          <Calendar className="h-3.5 w-3.5 text-[#0a2552]" />
          <span>{label}</span>
        </div>

        {/* Preset Badges */}
        {showPresets && (
          <div className="flex w-fit max-w-full min-w-0 flex-wrap items-center gap-0.5 rounded-xl bg-slate-100 p-1 2xl:flex-nowrap">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetClick(p.id)}
                className={`whitespace-nowrap px-1.5 py-1 rounded-lg text-[10px] font-semibold transition sm:px-2 2xl:px-1.5 ${
                  preset === p.id
                    ? 'bg-[#0a2552] font-bold text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white/70 hover:text-[#0a2552]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        {/* Date Pickers */}
        </div>

        {/* Keep the date fields aligned and readable at every width. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 2xl:flex-nowrap">
          <div className="flex h-9 min-w-[185px] flex-1 basis-[200px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 transition focus-within:border-[#0a2552] focus-within:bg-white 2xl:h-9 2xl:w-[154px] 2xl:min-w-0 2xl:flex-none 2xl:gap-1.5 2xl:px-2">
            <span className="shrink-0 text-[10px] font-semibold uppercase text-slate-400">From:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                if (onPresetChange) onPresetChange('custom');
                if (onFromDateChange) onFromDateChange(e.target.value);
              }}
              className="h-full w-full min-w-0 cursor-pointer bg-transparent text-xs font-medium text-slate-800 focus:outline-none 2xl:text-[11px]"
            />
          </div>

          <div className="flex h-9 min-w-[185px] flex-1 basis-[200px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 transition focus-within:border-[#0a2552] focus-within:bg-white 2xl:h-9 2xl:w-[154px] 2xl:min-w-0 2xl:flex-none 2xl:gap-1.5 2xl:px-2">
            <span className="shrink-0 text-[10px] font-semibold uppercase text-slate-400">To:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                if (onPresetChange) onPresetChange('custom');
                if (onToDateChange) onToDateChange(e.target.value);
              }}
              className="h-full w-full min-w-0 cursor-pointer bg-transparent text-xs font-medium text-slate-800 focus:outline-none 2xl:text-[11px]"
            />
          </div>

          {(fromDate || toDate || preset !== 'all') && (
            <button
              type="button"
              onClick={() => {
                if (onReset) onReset();
                else handlePresetClick('all');
              }}
              className="inline-flex h-9 w-9 items-center justify-center justify-self-end rounded-lg text-slate-500 transition hover:bg-blue-50 hover:text-[#0a2552]"
              title="Reset Date Filter"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Record count & Export Buttons */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 2xl:w-auto 2xl:min-w-max 2xl:flex-nowrap 2xl:justify-end 2xl:gap-3 2xl:border-l 2xl:border-t-0 2xl:pl-4 2xl:pt-0">
        <span className="whitespace-nowrap text-[11px] font-medium text-slate-500">
          Showing <strong className="text-slate-800 font-bold font-mono">{recordCount}</strong> records
        </span>

        <div className="flex flex-wrap items-center justify-end gap-2 2xl:flex-nowrap">
          {onExportCSV && (
            <button
              type="button"
              onClick={onExportCSV}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 shadow-sm transition hover:bg-emerald-100 active:scale-95"
              title="Export filtered records to CSV"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Export CSV</span>
            </button>
          )}

          {onExportPDF && (
            <button
              type="button"
              onClick={onExportPDF}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0a2552] px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#12396f] active:scale-95"
              title="Generate branded PDF report"
            >
              <FileText className="w-3.5 h-3.5 text-blue-100" />
              <span>Export PDF</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default DateRangeFilterBar;
