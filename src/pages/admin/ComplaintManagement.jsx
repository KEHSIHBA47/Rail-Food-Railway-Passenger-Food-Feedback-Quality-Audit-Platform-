import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import { TableSkeleton } from '../../components/common/Loading.jsx';
import ComplaintTable from '../../components/complaints/ComplaintTable.jsx';
import ComplaintFilters from '../../components/complaints/ComplaintFilters.jsx';
import { listComplaints } from '../../services/complaintService.js';
import { getVendorAndStationOptions } from '../../services/foodPackageService.js';
import { PAGE_SIZE } from '../../utils/constants.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function ComplaintManagement() {
  useDocumentTitle('Complaints');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ by: 'created_at', dir: 'desc' });
  const [options, setOptions] = useState({ vendors: [], stations: [] });
  const debouncedSearch = useDebounce(search);

  useEffect(() => {
    getVendorAndStationOptions().then(setOptions).catch(() => {});
  }, []);

  // Go back to page 1 whenever the search/filter changes.
  useEffect(() => setPage(1), [debouncedSearch, filters]);

  const { data, loading, error, reload } = useAsync(
    () => listComplaints({ page, search: debouncedSearch, filters, sortBy: sort.by, sortDir: sort.dir }),
    [page, debouncedSearch, JSON.stringify(filters), sort.by, sort.dir],
  );

  const onSort = (col) =>
    setSort((s) => ({ by: col, dir: s.by === col && s.dir === 'desc' ? 'asc' : 'desc' }));

  return (
    <div>
      <PageHeader title="Complaint management" subtitle="Search, filter and manage every passenger complaint." />

      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          className="field pl-9"
          placeholder="Search by reference, passenger name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search complaints"
        />
      </div>

      <ComplaintFilters filters={filters} onChange={setFilters} vendors={options.vendors} stations={options.stations} />

      <div className="mt-4">
        {error && <ErrorMessage message={error} onRetry={reload} />}
        {loading && !data && <TableSkeleton />}
        {data && data.rows.length === 0 && !loading && (
          <EmptyState title="No complaints found" message="Try a different search or clear the filters." />
        )}
        {data && data.rows.length > 0 && (
          <div className={loading ? 'opacity-60' : ''}>
            <ComplaintTable rows={data.rows} sortBy={sort.by} sortDir={sort.dir} onSort={onSort} />
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onChange={setPage} />
          </div>
        )}
      </div>
    </div>
  );
}
