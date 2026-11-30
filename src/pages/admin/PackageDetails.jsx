import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Pencil, Power, QrCode } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { CardSkeleton } from '../../components/common/Loading.jsx';
import { ActiveBadge, StatusBadge, PriorityBadge } from '../../components/common/Badge.jsx';
import QRCodeDisplay from '../../components/qr/QRCodeDisplay.jsx';
import PackageInfoCard from '../../components/complaints/PackageInfoCard.jsx';
import PackageForm from '../../components/forms/PackageForm.jsx';
import { getPackage, getPackageComplaints, setPackageActive, updatePackage } from '../../services/foodPackageService.js';
import { categoryLabel } from '../../utils/constants.js';
import { formatDate, formatDateTime, errorMessage } from '../../utils/formatters.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function PackageDetails() {
  const { id } = useParams();
  const { data, loading, error, reload } = useAsync(
    async () => {
      const [pkg, complaints] = await Promise.all([getPackage(id), getPackageComplaints(id)]);
      return { pkg, complaints };
    },
    [id],
  );
  useDocumentTitle(data?.pkg?.product_name || 'Package');
  const [editing, setEditing] = useState(false);
  const [confirmToggle, setConfirmToggle] = useState(false);
  const [toggling, setToggling] = useState(false);

  if (loading && !data) return <CardSkeleton lines={6} />;
  if (error) return <ErrorMessage message={error} onRetry={reload} />;
  if (!data?.pkg) return <EmptyState title="Package not found" action={<Button to="/admin/packages">Back</Button>} />;

  const { pkg, complaints } = data;

  const toggle = async () => {
    setToggling(true);
    try {
      await setPackageActive(pkg.id, !pkg.is_active);
      toast.success(pkg.is_active ? 'Package deactivated' : 'Package activated');
      setConfirmToggle(false);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setToggling(false);
    }
  };

  const save = async (values) => {
    try {
      await updatePackage(pkg.id, values);
      toast.success('Package updated');
      setEditing(false);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div>
      <Link to="/admin/packages" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-navy-700">
        <ArrowLeft className="h-4 w-4" /> All packages
      </Link>
      <PageHeader
        title={pkg.product_name}
        subtitle={`Created ${formatDateTime(pkg.created_at)}`}
        actions={
          <>
            <ActiveBadge active={pkg.is_active} />
            <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>
            <Button variant={pkg.is_active ? 'danger' : 'success'} size="sm" icon={Power} onClick={() => setConfirmToggle(true)}>
              {pkg.is_active ? 'Deactivate' : 'Activate'}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-navy-900">Package information</h2>
            <PackageInfoCard pkg={pkg} verified={false} />
            <p className="mt-3 text-xs text-slate-500">
              Manufactured: {formatDate(pkg.manufacturing_date)} · Package token is secret and random. It is only stored inside the QR code.
            </p>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-navy-900">Complaint history ({complaints.length})</h2>
            {complaints.length === 0 ? (
              <p className="text-sm text-slate-500">No complaints for this package.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {complaints.map((c) => (
                  <li key={c.id}>
                    <Link to={`/admin/complaints/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-slate-50">
                      <div>
                        <p className="font-mono text-sm font-semibold text-navy-700">{c.complaint_reference}</p>
                        <p className="text-xs text-slate-500">{categoryLabel(c.category)} · {c.rating}★ · {formatDate(c.created_at)}</p>
                      </div>
                      <div className="flex gap-2">
                        <PriorityBadge priority={c.priority} />
                        <StatusBadge status={c.status} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="card h-fit p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-navy-900"><QrCode className="h-4 w-4" /> QR code</h2>
          <QRCodeDisplay pkg={pkg} />
          {!pkg.is_active && <p className="mt-3 rounded-lg bg-red-50 p-2 text-center text-xs text-red-700">Inactive: scanning shows a "deactivated" message.</p>}
        </section>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit package" size="lg">
        <PackageForm
          defaultValues={{
            product_name: pkg.product_name,
            vendor_name: pkg.vendor_name,
            station_name: pkg.station_name || '',
            train_number: pkg.train_number || '',
            batch_number: pkg.batch_number,
            manufacturing_date: pkg.manufacturing_date || '',
            expiry_date: pkg.expiry_date || '',
            is_active: pkg.is_active,
          }}
          onSubmit={save}
        />
      </Modal>

      <ConfirmDialog
        open={confirmToggle}
        title={pkg.is_active ? 'Deactivate package?' : 'Activate package?'}
        message={
          pkg.is_active
            ? 'Passengers scanning this QR code will no longer be able to submit complaints. Existing complaints are kept.'
            : 'Passengers will be able to submit complaints for this package again.'
        }
        confirmLabel={pkg.is_active ? 'Deactivate' : 'Activate'}
        variant={pkg.is_active ? 'danger' : 'success'}
        loading={toggling}
        onConfirm={toggle}
        onCancel={() => setConfirmToggle(false)}
      />
    </div>
  );
}
