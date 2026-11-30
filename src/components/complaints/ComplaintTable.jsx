import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { StatusBadge, PriorityBadge } from '../common/Badge.jsx';
import { categoryLabel } from '../../utils/constants.js';
import { formatDate } from '../../utils/formatters.js';

const COLUMNS = [
  { key: 'complaint_reference', label: 'Reference', sortable: true },
  { key: 'passenger_name', label: 'Passenger', sortable: true },
  { key: 'product', label: 'Food / Vendor' },
  { key: 'category', label: 'Category', sortable: true },
  { key: 'rating', label: 'Rating', sortable: true },
  { key: 'priority', label: 'Priority', sortable: true },
  { key: 'status', label: 'Status', sortable: true },
  { key: 'assigned_to', label: 'Assigned team' },
  { key: 'created_at', label: 'Submitted', sortable: true },
];

export default function ComplaintTable({ rows, sortBy, sortDir, onSort }) {
  const SortIcon = ({ col }) => {
    if (sortBy !== col) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />;
    return sortDir === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />;
  };

  return (
    <div className="card overflow-x-auto">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.key} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                {c.sortable && onSort ? (
                  <button className="inline-flex items-center gap-1 hover:text-navy-800" onClick={() => onSort(c.key)}>
                    {c.label} <SortIcon col={c.key} />
                  </button>
                ) : (
                  c.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="whitespace-nowrap px-4 py-3">
                <Link to={`/admin/complaints/${r.id}`} className="font-mono font-semibold text-navy-700 hover:underline">
                  {r.complaint_reference}
                </Link>
              </td>
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{r.passenger_name}</p>
                <p className="text-xs text-slate-500">{r.passenger_email}</p>
                {r.passenger_phone && <p className="text-xs text-slate-500">{r.passenger_phone}</p>}
              </td>
              <td className="px-4 py-3">
                <p className="text-slate-800">{r.food_packages?.product_name}</p>
                <p className="text-xs text-slate-500">
                  {r.food_packages?.vendor_name} · Batch {r.food_packages?.batch_number}
                </p>
              </td>
              <td className="px-4 py-3">{categoryLabel(r.category)}</td>
              <td className="px-4 py-3 text-center">{r.rating}★</td>
              <td className="px-4 py-3"><PriorityBadge priority={r.priority} /></td>
              <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
              <td className="px-4 py-3 text-xs text-slate-600">{r.assigned_to || '—'}</td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(r.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
