import { STATUS_MAP, PRIORITY_MAP, AUDIT_STATUS_MAP, EMAIL_STATUS_MAP } from '../../utils/constants.js';

const COLORS = {
  blue: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  purple: 'bg-purple-50 text-purple-700 ring-purple-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/30',
  green: 'bg-green-50 text-green-700 ring-green-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  slate: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

export function Badge({ color = 'slate', children, className = '' }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${COLORS[color] || COLORS.slate} ${className}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const s = STATUS_MAP[status];
  return <Badge color={s?.color}>{s?.label ?? status}</Badge>;
}

export function PriorityBadge({ priority }) {
  const p = PRIORITY_MAP[priority];
  return <Badge color={p?.color}>{p?.label ?? priority}</Badge>;
}

export function AuditStatusBadge({ status }) {
  const s = AUDIT_STATUS_MAP[status];
  return <Badge color={s?.color}>{s?.label ?? status}</Badge>;
}

export function EmailStatusBadge({ status }) {
  if (status === 'none') return <Badge color="slate">Not sent</Badge>;
  const s = EMAIL_STATUS_MAP[status];
  return <Badge color={s?.color}>{s?.label ?? status}</Badge>;
}

export function ActiveBadge({ active }) {
  return <Badge color={active ? 'green' : 'red'}>{active ? 'Active' : 'Inactive'}</Badge>;
}

export default Badge;
