import { QrCode, UserRound } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import { CardSkeleton } from '../../components/common/Loading.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import StarRating from '../../components/forms/StarRating.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { getMyComplaints } from '../../services/complaintService.js';
import { categoryLabel } from '../../utils/constants.js';
import { formatDate } from '../../utils/formatters.js';

export default function UserDashboard() {
  useDocumentTitle('My Dashboard');
  const { user, profile } = useAuth();
  const { data, loading, error, reload } = useAsync(() => getMyComplaints(user.id), [user.id]);

  return (
    <div className="page-container py-8">
      <PageHeader
        title={`Hello, ${profile?.full_name?.split(' ')[0] || 'passenger'}`}
        subtitle="Complaints you submitted while logged in appear here."
        actions={
          <>
            <Button to="/profile" variant="secondary" icon={UserRound}>Profile</Button>
            <Button to="/scan" icon={QrCode}>New complaint</Button>
          </>
        }
      />

      {loading && <div className="grid gap-4 md:grid-cols-2"><CardSkeleton /><CardSkeleton /></div>}
      {error && <ErrorMessage message={error} onRetry={reload} />}
      {!loading && !error && data?.length === 0 && (
        <EmptyState
          title="No complaints yet"
          message="When you scan a food package QR code while logged in, your complaint will be listed here."
          action={<Button to="/scan" icon={QrCode}>Scan a QR code</Button>}
        />
      )}
      {!loading && data?.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((c) => (
            <div key={c.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono font-semibold text-navy-800">{c.complaint_reference}</p>
                  <p className="text-sm text-slate-600">{categoryLabel(c.category)} · {c.food_packages?.product_name}</p>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
                <span>{formatDate(c.created_at)}</span>
                <StarRating value={c.rating} readOnly size="sm" />
              </div>
              {c.resolution_summary && (
                <p className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-slate-700">
                  <strong>Resolution:</strong> {c.resolution_summary}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
