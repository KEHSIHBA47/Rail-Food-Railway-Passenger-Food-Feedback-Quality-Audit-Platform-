import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, Copy, Search, Globe, QrCode, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/common/Button.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { categoryLabel, LAST_CONFIRMATION_KEY } from '../../utils/constants.js';
import { formatDateTime } from '../../utils/formatters.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function ComplaintConfirmation() {
  useDocumentTitle('Complaint Submitted');
  const location = useLocation();

  const data = useMemo(() => {
    if (location.state?.complaint_reference) return location.state;
    try {
      return JSON.parse(sessionStorage.getItem(LAST_CONFIRMATION_KEY) || 'null');
    } catch {
      return null;
    }
  }, [location.state]);

  if (!data) {
    return (
      <div className="page-container max-w-xl py-12">
        <EmptyState
          title="No recent complaint"
          message="Confirmation details are shown right after you submit a complaint."
          action={<Button to="/scan" icon={QrCode}>Submit a complaint</Button>}
        />
      </div>
    );
  }

  const trackUrl = `/track?ref=${encodeURIComponent(data.complaint_reference)}&token=${encodeURIComponent(data.tracking_token)}`;
  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Copy failed');
    }
  };

  return (
    <div className="page-container max-w-2xl py-8 sm:py-12">
      <div className="card overflow-hidden">
        <div className="bg-green-50 px-6 py-8 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-rail-green" />
          <h1 className="mt-3 text-2xl font-bold text-navy-900">Complaint submitted</h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-700">
            Your complaint has been submitted successfully. The railway quality team will review your complaint. You will receive an email when the issue is resolved.
          </p>
        </div>

        <div className="space-y-5 p-6">
          <div className="rounded-xl border-2 border-navy-200 bg-navy-50 p-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Complaint reference</p>
            <p className="mt-1 font-mono text-2xl font-bold text-navy-900">{data.complaint_reference}</p>
            <button onClick={() => copy(data.complaint_reference, 'Reference')} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-navy-700">
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Food product</dt><dd className="font-medium text-navy-900">{data.food_product}</dd></div>
            <div><dt className="text-slate-500">Complaint category</dt><dd className="font-medium text-navy-900">{data.category_label || categoryLabel(data.category)}</dd></div>
            <div><dt className="text-slate-500">Submitted on</dt><dd className="font-medium text-navy-900">{formatDateTime(data.created_at)}</dd></div>
            <div><dt className="text-slate-500">Expected next step</dt><dd className="font-medium text-navy-900">Review by the railway quality team</dd></div>
          </dl>

          {data.tracking_token && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <KeyRound className="h-4 w-4" /> Your private tracking code
              </p>
              <p className="mt-1 text-xs text-amber-900">
                Save this code (or bookmark the Track button below). It is shown only once. You can also track using your reference number and email address.
              </p>
              <p className="mt-2 break-all rounded-lg bg-white px-3 py-2 font-mono text-xs text-slate-800">{data.tracking_token}</p>
              <button onClick={() => copy(data.tracking_token, 'Tracking code')} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-amber-900">
                <Copy className="h-3.5 w-3.5" /> Copy tracking code
              </button>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-3">
            <Button to={trackUrl} icon={Search}>Track complaint</Button>
            <Button to="/" variant="secondary" icon={Globe}>Visit website</Button>
            <Button to="/scan" variant="secondary" icon={QrCode}>Submit another</Button>
          </div>
        </div>
      </div>
      <p className="mt-6 text-center text-xs text-slate-500">
        Need urgent help? Call Railway Helpline 139. <Link to="/" className="underline">Learn more about RailFood</Link>.
      </p>
    </div>
  );
}
