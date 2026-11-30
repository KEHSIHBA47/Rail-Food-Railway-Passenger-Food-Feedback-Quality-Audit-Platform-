import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Search, ShieldCheck, FileSearch, Wrench, CheckCircle2 } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { Input } from '../../components/common/Input.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import StatusTimeline from '../../components/complaints/StatusTimeline.jsx';
import { trackComplaint } from '../../services/complaintService.js';
import { trackSchema } from '../../utils/validators.js';
import { categoryLabel } from '../../utils/constants.js';
import { formatDateTime, errorMessage } from '../../utils/formatters.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function TrackComplaint() {
  useDocumentTitle('Track Complaint');
  const [params] = useSearchParams();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const autoRan = useRef(false);

  const initialMethod = params.get('token') ? 'token' : 'email';
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(trackSchema),
    defaultValues: {
      reference: params.get('ref') || '',
      method: initialMethod,
      token: params.get('token') || '',
      email: '',
    },
  });
  const method = watch('method');

  const onSubmit = async (values) => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await trackComplaint({
        reference: values.reference,
        token: values.method === 'token' ? values.token : null,
        email: values.method === 'email' ? values.email : null,
      });
      if (!data) {
        setError('No complaint matches these details. Check the reference number and the tracking code or email address.');
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Opened from the confirmation page link: track automatically.
  useEffect(() => {
    if (!autoRan.current && params.get('ref') && params.get('token')) {
      autoRan.current = true;
      handleSubmit(onSubmit)();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="page-container max-w-3xl py-8 sm:py-12">
      <div className="text-center">
        <FileSearch className="mx-auto h-10 w-10 text-navy-700" />
        <h1 className="mt-3 text-2xl font-bold text-navy-900 sm:text-3xl">Track your complaint</h1>
        <p className="mt-2 text-slate-600">No login needed. For your privacy we ask for your reference number plus your tracking code or email.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="card mt-6 space-y-4 p-4 sm:p-6">
        <Input label="Complaint reference" required placeholder="RF-2026-000001" autoCapitalize="characters" {...register('reference')} error={errors.reference?.message} />

        <fieldset>
          <legend className="label">Verify with</legend>
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: 'token', label: 'Tracking code' },
              { value: 'email', label: 'Email address' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setValue('method', opt.value)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                  method === opt.value ? 'border-navy-600 bg-navy-50 text-navy-800' : 'border-slate-300 bg-white text-slate-600'
                }`}
                aria-pressed={method === opt.value}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        {method === 'token' ? (
          <Input label="Tracking code" required placeholder="The code shown after you submitted" {...register('token')} error={errors.token?.message} />
        ) : (
          <Input label="Email used for the complaint" required type="email" {...register('email')} error={errors.email?.message} />
        )}

        <Button type="submit" className="w-full" loading={loading} icon={Search}>
          Track complaint
        </Button>
        <p className="flex items-center justify-center gap-1 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5" /> Only you can see your complaint. Internal notes are never shown.
        </p>
      </form>

      {error && <ErrorMessage className="mt-6" title="Complaint not found" message={error} />}

      {result && (
        <div className="card mt-6 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Reference</p>
              <p className="font-mono text-xl font-bold text-navy-900">{result.complaint_reference}</p>
            </div>
            <StatusBadge status={result.status} />
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-slate-500">Category</dt><dd className="font-medium">{categoryLabel(result.category)}</dd></div>
            <div><dt className="text-slate-500">Food product</dt><dd className="font-medium">{result.food_product}</dd></div>
            <div><dt className="text-slate-500">Submitted</dt><dd className="font-medium">{formatDateTime(result.created_at)}</dd></div>
          </dl>

          {result.resolution_summary && (
            <div className={`mt-5 rounded-lg p-4 ${result.status === 'rejected' ? 'bg-red-50' : 'bg-green-50'}`}>
              <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                <CheckCircle2 className="h-4 w-4" /> {result.status === 'rejected' ? 'Reason' : 'Resolution summary'}
              </p>
              <p className="mt-1 text-sm text-slate-700">{result.resolution_summary}</p>
              {result.resolved_at && <p className="mt-1 text-xs text-slate-500">Resolved on {formatDateTime(result.resolved_at)}</p>}
            </div>
          )}
          {result.corrective_action && (
            <div className="mt-3 rounded-lg bg-navy-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                <Wrench className="h-4 w-4" /> Corrective action taken
              </p>
              <p className="mt-1 text-sm text-slate-700">{result.corrective_action}</p>
            </div>
          )}

          <h2 className="mb-3 mt-6 font-semibold text-navy-900">Investigation updates</h2>
          <StatusTimeline history={result.history} />
        </div>
      )}
    </div>
  );
}
