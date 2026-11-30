import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Search, ClipboardCheck, AlertOctagon } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { TableSkeleton } from '../../components/common/Loading.jsx';
import { AuditStatusBadge } from '../../components/common/Badge.jsx';
import AuditForm from '../../components/forms/AuditForm.jsx';
import { listAudits, createAudit, getRepeatOffenderVendors } from '../../services/auditService.js';
import { getVendorAndStationOptions } from '../../services/foodPackageService.js';
import { AUDIT_STATUSES } from '../../utils/constants.js';
import { formatDate, averageScore, errorMessage } from '../../utils/formatters.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

function ScorePill({ value }) {
  const color = value >= 8 ? 'bg-green-100 text-green-800' : value >= 5 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800';
  return <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${color}`}>{value}</span>;
}

export default function QualityAudit() {
  useDocumentTitle('Quality Audits');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);
  const [vendors, setVendors] = useState([]);
  const debounced = useDebounce(search);

  const { data, loading, error, reload } = useAsync(() => listAudits({ search: debounced, status }), [debounced, status]);
  const offenders = useAsync(() => getRepeatOffenderVendors({ threshold: 2, days: 90 }), []);

  useEffect(() => {
    getVendorAndStationOptions().then((o) => setVendors(o.vendors)).catch(() => {});
  }, []);

  const onCreate = async (values) => {
    try {
      await createAudit(values);
      toast.success('Audit created');
      setCreating(false);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Food quality audits"
        subtitle="Hygiene, packaging and quality inspections of vendors."
        actions={<Button icon={Plus} onClick={() => setCreating(true)}>New audit</Button>}
      />

      <section className="card mb-6 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-semibold text-navy-900">
          <AlertOctagon className="h-4 w-4 text-rail-red" /> Vendors with repeated complaints (last 90 days)
        </h2>
        {offenders.loading && <p className="mt-2 text-sm text-slate-400">Loading…</p>}
        {offenders.error && <p className="mt-2 text-sm text-red-600">{offenders.error}</p>}
        {offenders.data?.length === 0 && <p className="mt-2 text-sm text-slate-500">No vendor has 2 or more complaints in the last 90 days.</p>}
        {offenders.data?.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Vendor</th>
                  <th className="py-2 pr-4">Complaints</th>
                  <th className="py-2 pr-4">High / critical</th>
                  <th className="py-2 pr-4">Avg rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {offenders.data.map((v) => (
                  <tr key={v.vendor_name}>
                    <td className="py-2 pr-4 font-medium">{v.vendor_name}</td>
                    <td className="py-2 pr-4">{v.total}</td>
                    <td className="py-2 pr-4">{v.high_priority}</td>
                    <td className="py-2 pr-4">{v.avg_rating}★</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="field pl-9" placeholder="Search vendor, station or product" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search audits" />
        </div>
        <select className="field sm:w-64" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {AUDIT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>

      {error && <ErrorMessage message={error} onRetry={reload} />}
      {loading && !data && <TableSkeleton />}
      {data && data.length === 0 && (
        <EmptyState icon={ClipboardCheck} title="No audits yet" action={<Button icon={Plus} onClick={() => setCreating(true)}>New audit</Button>} />
      )}
      {data && data.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Audit</th>
                <th className="px-4 py-3">Vendor / Station</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Hygiene</th>
                <th className="px-4 py-3">Packaging</th>
                <th className="px-4 py-3">Quality</th>
                <th className="px-4 py-3">Avg</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Auditor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={`/admin/audits/${a.id}`} className="font-mono text-xs font-semibold text-navy-700 hover:underline">
                      AUD-{a.id.slice(0, 8).toUpperCase()}
                    </Link>
                    <p className="text-xs text-slate-500">{a.product_name || '—'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{a.vendor_name}</p>
                    <p className="text-xs text-slate-500">{a.station_name || '—'}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(a.audit_date)}</td>
                  <td className="px-4 py-3"><ScorePill value={a.hygiene_score} /></td>
                  <td className="px-4 py-3"><ScorePill value={a.packaging_score} /></td>
                  <td className="px-4 py-3"><ScorePill value={a.quality_score} /></td>
                  <td className="px-4 py-3 font-semibold">{averageScore(a)}</td>
                  <td className="px-4 py-3"><AuditStatusBadge status={a.audit_status} /></td>
                  <td className="px-4 py-3 text-xs text-slate-600">{a.auditor?.full_name || a.auditor?.email || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="New quality audit" size="lg">
        <AuditForm onSubmit={onCreate} vendors={vendors} submitLabel="Create audit" />
      </Modal>
    </div>
  );
}
