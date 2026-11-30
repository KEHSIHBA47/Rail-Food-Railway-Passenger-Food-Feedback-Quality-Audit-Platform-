import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Package } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { TableSkeleton } from '../../components/common/Loading.jsx';
import { ActiveBadge } from '../../components/common/Badge.jsx';
import { listPackages } from '../../services/foodPackageService.js';
import { formatDate } from '../../utils/formatters.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function FoodPackages() {
  useDocumentTitle('Food Packages');
  const [search, setSearch] = useState('');
  const [active, setActive] = useState('all');
  const debounced = useDebounce(search);
  const { data, loading, error, reload } = useAsync(() => listPackages({ search: debounced, active }), [debounced, active]);

  return (
    <div>
      <PageHeader
        title="Authorized food packages"
        subtitle="Each package has a unique secure token and QR code."
        actions={<Button to="/admin/packages/new" icon={Plus}>New package</Button>}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="field pl-9" placeholder="Search product, vendor, batch or station" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search packages" />
        </div>
        <select className="field sm:w-48" value={active} onChange={(e) => setActive(e.target.value)} aria-label="Filter by state">
          <option value="all">All packages</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
        </select>
      </div>

      {error && <ErrorMessage message={error} onRetry={reload} />}
      {loading && !data && <TableSkeleton />}
      {data && data.length === 0 && (
        <EmptyState icon={Package} title="No packages found" message="Create a package to generate its QR code." action={<Button to="/admin/packages/new" icon={Plus}>New package</Button>} />
      )}
      {data && data.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Station</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Complaints</th>
                <th className="px-4 py-3">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={`/admin/packages/${p.id}`} className="font-semibold text-navy-700 hover:underline">{p.product_name}</Link>
                  </td>
                  <td className="px-4 py-3">{p.vendor_name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{p.batch_number}</td>
                  <td className="px-4 py-3">{p.station_name || '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(p.expiry_date)}</td>
                  <td className="px-4 py-3 text-center">{p.complaint_count}</td>
                  <td className="px-4 py-3"><ActiveBadge active={p.is_active} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
