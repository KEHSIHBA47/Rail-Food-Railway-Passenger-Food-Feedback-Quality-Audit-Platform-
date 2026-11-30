import { Link } from 'react-router-dom';
import { Plus, Package, QrCode, Store, Info } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { TableSkeleton } from '../../components/common/Loading.jsx';
import { ActiveBadge } from '../../components/common/Badge.jsx';
import StatCard from '../../components/dashboard/StatCard.jsx';
import { listMyPackages } from '../../services/vendorService.js';
import { formatDate } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function VendorDashboard() {
  useDocumentTitle('Vendor Portal');
  const { profile } = useAuth();
  const { data, loading, error, reload } = useAsync(() => listMyPackages(), []);
  const active = data?.filter((p) => p.is_active).length ?? 0;
  const complaints = data?.reduce((s, p) => s + p.complaint_count, 0) ?? 0;
  const open = data?.reduce((s, p) => s + p.open_count, 0) ?? 0;

  return (
    <div className="page-container py-8">
      <PageHeader
        title="Vendor portal"
        subtitle={`${profile?.vendor_name} · Create food packages and print their RailFood QR codes.`}
        actions={<Button to="/vendor/packages/new" icon={Plus}>New package & QR code</Button>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="My packages" value={data?.length ?? '—'} icon={Package} />
        <StatCard label="Active packages" value={data ? active : '—'} icon={QrCode} tone="green" />
        <StatCard label="Complaints received" value={data ? complaints : '—'} icon={Store} tone="amber" hint={data ? `${open} still being investigated` : undefined} />
      </div>

      <p className="mb-4 flex gap-2 rounded-lg bg-navy-50 p-3 text-sm text-navy-800">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Print the QR code on each package. Passengers scan it to report problems. Complaint details are handled by the railway quality team; you only see counts here.
      </p>

      {error && <ErrorMessage message={error} onRetry={reload} />}
      {loading && !data && <TableSkeleton />}
      {data && data.length === 0 && (
        <EmptyState
          icon={Package}
          title="No packages yet"
          message="Create your first food package to generate its QR code."
          action={<Button to="/vendor/packages/new" icon={Plus}>New package</Button>}
        />
      )}
      {data && data.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Station / Train</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Complaints</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">QR code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-navy-800">{p.product_name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{p.batch_number}</td>
                  <td className="px-4 py-3">{p.station_name || '—'} {p.train_number ? `· ${p.train_number}` : ''}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(p.expiry_date)}</td>
                  <td className="px-4 py-3 text-center">{p.complaint_count}</td>
                  <td className="px-4 py-3"><ActiveBadge active={p.is_active} /></td>
                  <td className="px-4 py-3">
                    <Link to={`/vendor/packages/${p.id}`} className="inline-flex items-center gap-1 font-medium text-navy-700 hover:underline">
                      <QrCode className="h-4 w-4" /> View / download
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
