import { CircleDot, CheckCircle2, XCircle } from 'lucide-react';
import { statusLabel } from '../../utils/constants.js';
import { formatDateTime } from '../../utils/formatters.js';

// Vertical timeline of status changes. `names` maps user IDs to names (admin view).
export default function StatusTimeline({ history = [], names = {} }) {
  if (!history.length) return <p className="text-sm text-slate-500">No updates yet.</p>;
  return (
    <ol className="relative space-y-5 border-l-2 border-slate-200 pl-6">
      {history.map((h, i) => {
        const status = h.new_status || h.status;
        const Icon = status === 'resolved' || status === 'closed' ? CheckCircle2 : status === 'rejected' ? XCircle : CircleDot;
        const color = status === 'resolved' || status === 'closed' ? 'text-rail-green' : status === 'rejected' ? 'text-rail-red' : 'text-navy-600';
        return (
          <li key={h.id || i} className="relative">
            <Icon className={`absolute -left-[33px] top-0.5 h-5 w-5 rounded-full bg-white ${color}`} aria-hidden="true" />
            <p className="text-sm font-semibold text-navy-900">{statusLabel(status)}</p>
            <p className="text-xs text-slate-500">
              {formatDateTime(h.created_at)}
              {h.changed_by && names[h.changed_by] ? ` · by ${names[h.changed_by]}` : ''}
            </p>
            {h.remarks && <p className="mt-1 text-sm text-slate-700">{h.remarks}</p>}
          </li>
        );
      })}
    </ol>
  );
}
