import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { StatusBadge } from '../common/Badge.jsx';
import StarRating from '../forms/StarRating.jsx';
import { categoryLabel } from '../../utils/constants.js';
import { formatDate } from '../../utils/formatters.js';

// Compact complaint summary (used in passenger dashboard + mobile lists).
export default function ComplaintCard({ complaint, to }) {
  const body = (
    <div className="card flex items-start justify-between gap-3 p-4 transition hover:border-navy-300">
      <div className="min-w-0 space-y-1">
        <p className="font-mono text-sm font-semibold text-navy-800">{complaint.complaint_reference}</p>
        <p className="truncate text-sm text-slate-700">
          {categoryLabel(complaint.category)}
          {complaint.food_packages?.product_name ? ` · ${complaint.food_packages.product_name}` : ''}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" /> {formatDate(complaint.created_at)}
          </span>
          {complaint.rating && <StarRating value={complaint.rating} readOnly size="sm" />}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <StatusBadge status={complaint.status} />
        {to && <ChevronRight className="h-4 w-4 text-slate-400" />}
      </div>
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}
