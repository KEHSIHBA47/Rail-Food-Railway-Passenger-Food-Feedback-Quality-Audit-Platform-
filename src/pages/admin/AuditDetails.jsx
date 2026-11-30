import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Pencil, CheckCircle2 } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { CardSkeleton } from '../../components/common/Loading.jsx';
import { AuditStatusBadge, StatusBadge } from '../../components/common/Badge.jsx';
import AuditForm from '../../components/forms/AuditForm.jsx';
import {
  getAudit, updateAudit, markCorrectiveActionCompleted, getVendorAuditHistory, getRelatedComplaints,
} from '../../services/auditService.js';
import { categoryLabel } from '../../utils/constants.js';
import { formatDate, formatDateTime, averageScore, errorMessage } from '../../utils/formatters.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

function ScoreBar({ label, value }) {
  const color = value >= 8 ? 'bg-rail-green' : value >= 5 ? 'bg-rail-amber' : 'bg-rail-red';
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-slate-600">{label}</span>
        <span className="font-semibold">{value} / 10</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-slate-200">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${value * 10}%` }} />
      </div>
    </div>
  );
}

export default function AuditDetails() {
  const { id } = useParams();
  const { data, loading, error, reload } = useAsync(async () => {
    const audit = await getAudit(id);
    if (!audit) return { audit: null };
    const [history, related] = await Promise.all([
      getVendorAuditHistory(audit.vendor_name),
      getRelatedComplaints(audit.vendor_name),
    ]);
    return { audit, history, related };
  }, [id]);
  const [editing, setEditing] = useState(false);
  const [confirmDone, setConfirmDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const audit = data?.audit;
  useDocumentTitle(audit ? `Audit ${audit.vendor_name}` : 'Audit');

  if (loading && !data) return <CardSkeleton lines={6} />;
  if (error) return <ErrorMessage message={error} onRetry={reload} />;
  if (!audit) return <EmptyState title="Audit not found" action={<Button to="/admin/audits">Back</Button>} />;

  const save = async (values) => {
    try {
      await updateAudit(audit.id, values);
      toast.success('Audit updated');
      setEditing(false);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const markDone = async () => {
    setBusy(true);
    try {
      await markCorrectiveActionCompleted(audit.id);
      toast.success('Corrective action marked as completed');
      setConfirmDone(false);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Link to="/admin/audits" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-navy-700">
        <ArrowLeft className="h-4 w-4" /> All audits
      </Link>
      <PageHeader
        title={`AUD-${audit.id.slice(0, 8).toUpperCase()} · ${audit.vendor_name}`}
        subtitle={`Audited ${formatDate(audit.audit_date)} by ${audit.auditor?.full_name || audit.auditor?.email || 'unknown'} · updated ${formatDateTime(audit.updated_at)}`}
        actions={
          <>
            <AuditStatusBadge status={audit.audit_status} />
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>
            {audit.audit_status === 'corrective_action_required' && (
              <Button size="sm" variant="success" icon={CheckCircle2} onClick={() => setConfirmDone(true)}>
                Mark corrective action completed
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold text-navy-900">Scores (average {averageScore(audit)})</h2>
          <ScoreBar label="Hygiene" value={audit.hygiene_score} />
          <ScoreBar label="Packaging" value={audit.packaging_score} />
          <ScoreBar label="Food quality" value={audit.quality_score} />
          <dl className="space-y-1 border-t border-slate-100 pt-3 text-sm">
            <div className="flex gap-2"><dt className="w-20 text-slate-500">Station</dt><dd>{audit.station_name || '—'}</dd></div>
            <div className="flex gap-2"><dt className="w-20 text-slate-500">Product</dt><dd>{audit.product_name || '—'}</dd></div>
          </dl>
        </section>

        <section className="card space-y-4 p-5 lg:col-span-2">
          <div>
            <h2 className="font-semibold text-navy-900">Inspection remarks</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{audit.remarks || '—'}</p>
          </div>
          <div>
            <h2 className="font-semibold text-navy-900">Corrective action</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{audit.corrective_action || '—'}</p>
          </div>
        </section>

        <section className="card p-5 lg:col-span-1">
          <h2 className="mb-3 font-semibold text-navy-900">Audit history for this vendor</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {data.history.map((h) => (
              <li key={h.id} className={`py-2 ${h.id === audit.id ? 'font-semibold' : ''}`}>
                <Link to={`/admin/audits/${h.id}`} className="flex items-center justify-between gap-2">
                  <span>{formatDate(h.audit_date)} · avg {averageScore(h)}</span>
                  <AuditStatusBadge status={h.audit_status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-3 font-semibold text-navy-900">Related complaints for {audit.vendor_name} ({data.related.length})</h2>
          {data.related.length === 0 ? (
            <p className="text-sm text-slate-500">No complaints for this vendor.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.related.slice(0, 20).map((c) => (
                <li key={c.id}>
                  <Link to={`/admin/complaints/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:bg-slate-50">
                    <div>
                      <p className="font-mono text-sm font-semibold text-navy-700">{c.complaint_reference}</p>
                      <p className="text-xs text-slate-500">
                        {categoryLabel(c.category)} · {c.food_packages?.product_name} · {c.food_packages?.station_name || '—'} · {formatDate(c.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={c.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit audit" size="lg">
        <AuditForm
          defaultValues={{
            vendor_name: audit.vendor_name,
            station_name: audit.station_name || '',
            product_name: audit.product_name || '',
            audit_date: audit.audit_date,
            hygiene_score: audit.hygiene_score,
            packaging_score: audit.packaging_score,
            quality_score: audit.quality_score,
            remarks: audit.remarks || '',
            corrective_action: audit.corrective_action || '',
            audit_status: audit.audit_status,
          }}
          onSubmit={save}
        />
      </Modal>

      <ConfirmDialog
        open={confirmDone}
        title="Mark corrective action completed?"
        message="The audit status will change to “Corrective Action Completed”. This change is recorded in the audit log."
        confirmLabel="Mark completed"
        variant="success"
        loading={busy}
        onConfirm={markDone}
        onCancel={() => setConfirmDone(false)}
      />
    </div>
  );
}
