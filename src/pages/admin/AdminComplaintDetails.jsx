import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Mail, Phone, UserRound, CheckCircle2, Save, StickyNote, Send, RotateCw, History, ImageIcon, Package, AlertTriangle,
} from 'lucide-react';

import Button from '../../components/common/Button.jsx';
import { Select, Textarea } from '../../components/common/Input.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { CardSkeleton } from '../../components/common/Loading.jsx';
import { StatusBadge, PriorityBadge, EmailStatusBadge } from '../../components/common/Badge.jsx';
import StatusTimeline from '../../components/complaints/StatusTimeline.jsx';
import ImageGallery from '../../components/complaints/ImageGallery.jsx';
import PackageInfoCard from '../../components/complaints/PackageInfoCard.jsx';
import StarRating from '../../components/forms/StarRating.jsx';

import {
  getComplaintDetails, updateComplaint, addInternalNote, resolveComplaint, getComplaintAuditLogs, getProfileNames,
} from '../../services/complaintService.js';
import { retryResolutionEmail, sendResolutionEmail, summarizeEmailStatus } from '../../services/emailService.js';
import { resolveSchema } from '../../utils/validators.js';
import { COMPLAINT_STATUSES, PRIORITIES, ASSIGNMENT_TEAMS, OPEN_STATUSES, categoryLabel } from '../../utils/constants.js';
import { formatDateTime, errorMessage } from '../../utils/formatters.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

function Card({ title, icon: Icon, children, className = '' }) {
  return (
    <section className={`card p-4 sm:p-5 ${className}`}>
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-navy-900">
        {Icon && <Icon className="h-4 w-4 text-navy-600" />} {title}
      </h2>
      {children}
    </section>
  );
}

export default function AdminComplaintDetails() {
  const { id } = useParams();
  const [complaint, setComplaint] = useState(null);
  const [logs, setLogs] = useState([]);
  const [names, setNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useDocumentTitle(complaint?.complaint_reference || 'Complaint');

  // Management form state
  const [form, setForm] = useState({ status: '', priority: '', assigned_to: '', corrective_action: '', remarks: '' });
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [confirmResolve, setConfirmResolve] = useState(null);
  const [resolving, setResolving] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);

  const resolveForm = useForm({ resolver: zodResolver(resolveSchema), defaultValues: { resolution_summary: '', corrective_action: '' } });

  const load = async () => {
    setError('');
    try {
      const data = await getComplaintDetails(id);
      if (!data) {
        setError('Complaint not found, or you do not have permission to view it.');
        setLoading(false);
        return;
      }
      setComplaint(data);
      setForm({
        status: data.status,
        priority: data.priority,
        assigned_to: data.assigned_to || '',
        corrective_action: data.corrective_action || '',
        remarks: '',
      });
      resolveForm.reset({ resolution_summary: data.resolution_summary || '', corrective_action: data.corrective_action || '' });
      const [auditLogs, nameMap] = await Promise.all([
        getComplaintAuditLogs(id),
        getProfileNames([...data.complaint_status_history.map((h) => h.changed_by), ...data.complaint_notes.map((n) => n.created_by)]),
      ]);
      setLogs(auditLogs);
      setNames(nameMap);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const email = useMemo(() => summarizeEmailStatus(complaint?.email_notifications), [complaint]);

  if (loading) return <div className="space-y-4"><CardSkeleton lines={5} /><CardSkeleton lines={5} /></div>;
  if (error) return <ErrorMessage message={error} onRetry={load} />;

  const isOpen = OPEN_STATUSES.includes(complaint.status);
  const isResolved = complaint.status === 'resolved' || complaint.status === 'closed';

  // Status options the admin may choose here (resolving uses the dedicated button).
  const statusOptions = COMPLAINT_STATUSES.filter((s) => {
    if (s.value === 'resolved') return complaint.status === 'resolved';
    if (s.value === 'closed') return ['resolved', 'rejected', 'closed'].includes(complaint.status);
    if (complaint.status === 'closed') return false;
    return true;
  });

  const saveChanges = async () => {
    if (form.status === 'rejected' && complaint.status !== 'rejected' && !form.remarks.trim()) {
      toast.error('Please write a reason (remarks) when rejecting a complaint.');
      return;
    }
    setSaving(true);
    try {
      await updateComplaint(complaint.id, {
        status: form.status !== complaint.status ? form.status : null,
        priority: form.priority !== complaint.priority ? form.priority : null,
        assigned_to: form.assigned_to !== (complaint.assigned_to || '') ? form.assigned_to : null,
        corrective_action: form.corrective_action !== (complaint.corrective_action || '') ? form.corrective_action : null,
        remarks: form.remarks,
      });
      toast.success('Complaint updated');
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const saveNote = async () => {
    if (!note.trim()) return;
    setAddingNote(true);
    try {
      await addInternalNote(complaint.id, note);
      setNote('');
      toast.success('Internal note added');
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setAddingNote(false);
    }
  };

  const doResolve = async () => {
    if (resolving) return; // duplicate-click guard
    setResolving(true);
    try {
      const result = await resolveComplaint(complaint.id, confirmResolve);
      if (result.email?.status === 'failed') {
        toast.error('Complaint resolved, but email notification failed. Please retry the notification.', { duration: 8000 });
      } else if (result.email?.test_mode) {
        toast.success('Complaint resolved. (Email TEST MODE: logged, not actually delivered.)', { duration: 6000 });
      } else if (result.already_resolved) {
        toast(result.message || 'This complaint was already resolved.');
      } else {
        toast.success('Complaint resolved and passenger notified by email.');
      }
      setConfirmResolve(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setResolving(false);
    }
  };

  const doEmail = async (retry) => {
    setEmailBusy(true);
    try {
      const res = retry ? await retryResolutionEmail(complaint.id) : await sendResolutionEmail(complaint.id);
      if (res.email?.status === 'sent') toast.success(res.email.test_mode ? 'Email logged (TEST MODE).' : 'Email sent to the passenger.');
      else if (res.email?.status === 'failed') toast.error('Email notification failed again. Check the EmailJS settings and retry.');
      else toast(res.message || 'Done');
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setEmailBusy(false);
    }
  };

  return (
    <div>
      <Link to="/admin/complaints" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-navy-700">
        <ArrowLeft className="h-4 w-4" /> All complaints
      </Link>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-bold text-navy-900">{complaint.complaint_reference}</h1>
        <StatusBadge status={complaint.status} />
        <PriorityBadge priority={complaint.priority} />
        <span className="text-sm text-slate-500">Submitted {formatDateTime(complaint.created_at)}</span>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* LEFT: information */}
        <div className="space-y-6 xl:col-span-2">
          <Card title="Complaint" icon={AlertTriangle}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 text-sm">
                <p className="flex items-center gap-2"><UserRound className="h-4 w-4 text-slate-400" /> <strong>{complaint.passenger_name}</strong></p>
                <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-slate-400" /> {complaint.passenger_email}</p>
                <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-slate-400" /> {complaint.passenger_phone || '—'}</p>
                <p className="text-xs text-slate-500">{complaint.user_id ? 'Registered passenger' : 'Guest submission'}</p>
              </div>
              <dl className="space-y-1.5 text-sm">
                <div className="flex gap-2"><dt className="w-24 text-slate-500">Category</dt><dd className="font-medium">{categoryLabel(complaint.category)}</dd></div>
                <div className="flex items-center gap-2"><dt className="w-24 text-slate-500">Rating</dt><dd><StarRating value={complaint.rating} readOnly size="sm" /></dd></div>
                <div className="flex gap-2"><dt className="w-24 text-slate-500">Train</dt><dd>{complaint.train_number || '—'}</dd></div>
                <div className="flex gap-2"><dt className="w-24 text-slate-500">Station</dt><dd>{complaint.station_name || '—'}</dd></div>
                <div className="flex gap-2"><dt className="w-24 text-slate-500">Assigned</dt><dd>{complaint.assigned_to || '—'}</dd></div>
              </dl>
            </div>
            <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-800 whitespace-pre-wrap">{complaint.description}</div>
            {complaint.resolution_summary && (
              <div className="mt-3 rounded-lg bg-green-50 p-4 text-sm">
                <p className="font-semibold text-green-900">{complaint.status === 'rejected' ? 'Rejection reason' : 'Resolution summary'}</p>
                <p className="mt-1 text-slate-700">{complaint.resolution_summary}</p>
                {complaint.resolved_at && <p className="mt-1 text-xs text-slate-500">Resolved {formatDateTime(complaint.resolved_at)}</p>}
              </div>
            )}
          </Card>

          <Card title="Food package" icon={Package}>
            <PackageInfoCard pkg={complaint.food_packages} verified={false} />
            <Link to={`/admin/packages/${complaint.food_package_id}`} className="mt-2 inline-block text-sm font-medium text-navy-700">
              View package & complaint history →
            </Link>
          </Card>

          <Card title={`Images (${complaint.complaint_images.length})`} icon={ImageIcon}>
            <ImageGallery images={complaint.complaint_images} />
          </Card>

          <Card title="Status history" icon={History}>
            <StatusTimeline history={complaint.complaint_status_history} names={names} />
          </Card>

          <Card title="Internal investigation notes (never shown to passenger)" icon={StickyNote}>
            {complaint.complaint_notes.length === 0 && <p className="mb-3 text-sm text-slate-500">No internal notes yet.</p>}
            <ul className="mb-4 space-y-3">
              {complaint.complaint_notes.map((n) => (
                <li key={n.id} className="rounded-lg border border-amber-100 bg-amber-50/60 p-3 text-sm">
                  <p className="whitespace-pre-wrap text-slate-800">{n.note}</p>
                  <p className="mt-1 text-xs text-slate-500">{names[n.created_by] || 'Admin'} · {formatDateTime(n.created_at)}</p>
                </li>
              ))}
            </ul>
            <Textarea rows={3} placeholder="Add an investigation remark…" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
            <Button className="mt-2" size="sm" icon={StickyNote} onClick={saveNote} loading={addingNote} disabled={!note.trim()}>
              Add note
            </Button>
          </Card>

          <Card title="Activity log" icon={History}>
            {logs.length === 0 ? (
              <p className="text-sm text-slate-500">No administrative actions yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {logs.map((l) => (
                  <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="font-mono text-xs text-navy-700">{l.action}</span>
                    <span className="text-xs text-slate-500">{l.profiles?.full_name || l.profiles?.email || 'System'} · {formatDateTime(l.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* RIGHT: actions */}
        <div className="space-y-6">
          {complaint.status !== 'closed' && (
            <Card title="Manage complaint" icon={Save}>
              <div className="space-y-3">
                <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} options={statusOptions} />
                <Select label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} options={PRIORITIES} />
                <Select
                  label="Assigned team"
                  value={form.assigned_to}
                  onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                  options={ASSIGNMENT_TEAMS.map((t) => ({ value: t, label: t }))}
                  placeholder="Not assigned"
                />
                <Textarea label="Corrective action" rows={3} value={form.corrective_action} onChange={(e) => setForm({ ...form, corrective_action: e.target.value })} maxLength={2000} />
                <Textarea
                  label="Update for passenger (public remarks)"
                  hint="Shown on the passenger's tracking page with the status change."
                  rows={2}
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  maxLength={2000}
                />
                <Button className="w-full" icon={Save} onClick={saveChanges} loading={saving}>
                  Save changes
                </Button>
              </div>
            </Card>
          )}

          {isOpen && (
            <Card title="Resolve complaint" icon={CheckCircle2} className="border-green-200">
              <form onSubmit={resolveForm.handleSubmit((v) => setConfirmResolve(v))} noValidate className="space-y-3">
                <Textarea
                  label="Resolution summary"
                  required
                  rows={4}
                  hint="This is emailed to the passenger."
                  {...resolveForm.register('resolution_summary')}
                  error={resolveForm.formState.errors.resolution_summary?.message}
                />
                <Textarea label="Corrective action (optional)" rows={2} {...resolveForm.register('corrective_action')} />
                <Button type="submit" variant="success" className="w-full" icon={CheckCircle2}>
                  Resolve Complaint
                </Button>
              </form>
            </Card>
          )}

          {isResolved && (
            <Card title="Email notification" icon={Mail}>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Resolution email</span>
                <EmailStatusBadge status={email.status} />
              </div>
              {email.status === 'failed' && (
                <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  Complaint resolved, but email notification failed. Please retry the notification.
                  {email.latest?.error_message && <span className="mt-1 block text-xs text-red-700">Reason: {email.latest.error_message}</span>}
                </p>
              )}
              {email.status === 'sent' && (
                <p className="mt-2 text-xs text-slate-500">
                  Sent to {email.latest.recipient_email} on {formatDateTime(email.latest.sent_at)}
                  {email.latest.provider_response?.startsWith('[TEST MODE]') && ' (TEST MODE – not actually delivered)'}
                </p>
              )}
              {email.status === 'failed' && (
                <Button className="mt-3 w-full" variant="danger" icon={RotateCw} loading={emailBusy} onClick={() => doEmail(true)}>
                  Retry email notification
                </Button>
              )}
              {email.status === 'none' && (
                <Button className="mt-3 w-full" icon={Send} loading={emailBusy} onClick={() => doEmail(false)}>
                  Send resolution email
                </Button>
              )}
              {complaint.email_notifications.length > 0 && (
                <ul className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  {complaint.email_notifications.map((n) => (
                    <li key={n.id} className="flex justify-between gap-2">
                      <span>{formatDateTime(n.created_at)}</span>
                      <EmailStatusBadge status={n.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmResolve)}
        title="Resolve this complaint?"
        message={`The complaint will be marked as resolved and an email will be sent to ${complaint.passenger_email}.`}
        confirmLabel="Resolve & notify"
        variant="success"
        loading={resolving}
        onConfirm={doResolve}
        onCancel={() => setConfirmResolve(null)}
      />
    </div>
  );
}
