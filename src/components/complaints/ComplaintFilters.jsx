import { RotateCcw } from 'lucide-react';
import { COMPLAINT_STATUSES, COMPLAINT_CATEGORIES, PRIORITIES } from '../../utils/constants.js';

const toOptions = (list) => list.map((v) => ({ value: v, label: v }));

// Filter bar shared by the dashboard and complaint management pages.
export default function ComplaintFilters({ filters, onChange, vendors = [], stations = [] }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });
  const hasFilters = Object.values(filters).some(Boolean);

  const selects = [
    { key: 'status', label: 'Status', options: COMPLAINT_STATUSES },
    { key: 'category', label: 'Category', options: COMPLAINT_CATEGORIES },
    { key: 'priority', label: 'Priority', options: PRIORITIES },
    { key: 'vendor', label: 'Vendor', options: toOptions(vendors) },
    { key: 'station', label: 'Station', options: toOptions(stations) },
  ];

  return (
    <div className="card grid grid-cols-2 gap-3 p-4 md:grid-cols-4 xl:grid-cols-8">
      {selects.map((s) => (
        <label key={s.key} className="text-xs font-medium text-slate-600">
          {s.label}
          <select className="field mt-1 py-2" value={filters[s.key] || ''} onChange={set(s.key)}>
            <option value="">All</option>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
      ))}
      <label className="text-xs font-medium text-slate-600">
        From
        <input type="date" className="field mt-1 py-2" value={filters.dateFrom || ''} onChange={set('dateFrom')} />
      </label>
      <label className="text-xs font-medium text-slate-600">
        To
        <input type="date" className="field mt-1 py-2" value={filters.dateTo || ''} onChange={set('dateTo')} />
      </label>
      {hasFilters && (
        <button
          onClick={() => onChange({})}
          className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg text-sm font-medium text-navy-700 hover:bg-navy-50 md:col-span-4 xl:col-span-8"
        >
          <RotateCcw className="h-4 w-4" /> Clear filters
        </button>
      )}
    </div>
  );
}
