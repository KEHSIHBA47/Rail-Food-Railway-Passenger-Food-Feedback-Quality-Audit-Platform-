import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquareWarning, Inbox, Hourglass, Microscope, CheckCircle2, XCircle, Star, ShieldAlert, RefreshCw,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import { CardSkeleton } from '../../components/common/Loading.jsx';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge.jsx';
import StatCard from '../../components/dashboard/StatCard.jsx';
import ChartCard from '../../components/dashboard/ChartCard.jsx';
import { CategoryBarChart, VendorBarChart, TrendLineChart } from '../../components/dashboard/Charts.jsx';
import ComplaintFilters from '../../components/complaints/ComplaintFilters.jsx';
import { getComplaintsForDashboard } from '../../services/complaintService.js';
import { getVendorAndStationOptions } from '../../services/foodPackageService.js';
import { buildDashboardStats } from '../../utils/dashboardStats.js';
import { categoryLabel } from '../../utils/constants.js';
import { timeAgo } from '../../utils/formatters.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function AdminDashboard() {
  useDocumentTitle('Admin Dashboard');
  const [filters, setFilters] = useState({});
  const [options, setOptions] = useState({ vendors: [], stations: [] });

  useEffect(() => {
    getVendorAndStationOptions().then(setOptions).catch(() => {});
  }, []);

  const { data: rows, loading, error, reload } = useAsync(() => getComplaintsForDashboard(filters), [JSON.stringify(filters)]);
  const stats = rows ? buildDashboardStats(rows, filters) : null;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Live statistics from the complaints database."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={reload} loading={loading}>Refresh</Button>}
      />

      <ComplaintFilters filters={filters} onChange={setFilters} vendors={options.vendors} stations={options.stations} />

      {error && <ErrorMessage className="mt-6" message={error} onRetry={reload} />}

      {loading && !stats && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} lines={1} />)}
        </div>
      )}

      {stats && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total complaints" value={stats.totals.total} icon={MessageSquareWarning} />
            <StatCard label="New (submitted)" value={stats.totals.new} icon={Inbox} tone="blue" />
            <StatCard label="Pending (open)" value={stats.totals.pending} icon={Hourglass} tone="amber" />
            <StatCard label="Under investigation" value={stats.totals.investigating} icon={Microscope} tone="purple" />
            <StatCard label="Resolved / closed" value={stats.totals.resolved} icon={CheckCircle2} tone="green" />
            <StatCard label="Rejected" value={stats.totals.rejected} icon={XCircle} tone="red" />
            <StatCard label="Average food rating" value={stats.totals.avgRating ? `${stats.totals.avgRating} / 5` : '—'} icon={Star} tone="amber" />
            <StatCard label="Open hygiene alerts" value={stats.highPriorityHygiene.length} icon={ShieldAlert} tone="red" hint="High/critical, still open" />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <ChartCard title="Complaint trend" subtitle="Complaints per day" empty={!stats.totals.total}>
              <TrendLineChart data={stats.trend} />
            </ChartCard>
            <ChartCard title="Complaints by category" empty={!stats.byCategory.length}>
              <CategoryBarChart data={stats.byCategory} />
            </ChartCard>
            <ChartCard title="Complaints by vendor" subtitle="Top 8 vendors" empty={!stats.byVendor.length}>
              <VendorBarChart data={stats.byVendor} />
            </ChartCard>

            <section className="card p-4 sm:p-5">
              <h2 className="flex items-center gap-2 font-semibold text-navy-900">
                <ShieldAlert className="h-4 w-4 text-rail-red" /> High-priority hygiene complaints
              </h2>
              {stats.highPriorityHygiene.length === 0 ? (
                <p className="mt-6 text-center text-sm text-slate-400">No open high-priority hygiene complaints 🎉</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {stats.highPriorityHygiene.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                      <Link to={`/admin/complaints/${c.id}`} className="min-w-0">
                        <p className="font-mono text-sm font-semibold text-navy-700">{c.complaint_reference}</p>
                        <p className="truncate text-xs text-slate-500">{categoryLabel(c.category)} · {c.food_packages?.vendor_name}</p>
                      </Link>
                      <PriorityBadge priority={c.priority} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="card mt-6 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-navy-900">Recent complaints</h2>
              <Link to="/admin/complaints" className="text-sm font-medium text-navy-700">View all →</Link>
            </div>
            {stats.recent.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No complaints yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {stats.recent.map((c) => (
                  <li key={c.id}>
                    <Link to={`/admin/complaints/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-semibold text-navy-700">{c.complaint_reference}</p>
                        <p className="truncate text-xs text-slate-500">
                          {c.passenger_name} · {c.food_packages?.product_name} · {timeAgo(c.created_at)}
                        </p>
                      </div>
                      <StatusBadge status={c.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
