import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Pencil, QrCode } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { CardSkeleton } from '../../components/common/Loading.jsx';
import { ActiveBadge } from '../../components/common/Badge.jsx';
import QRCodeDisplay from '../../components/qr/QRCodeDisplay.jsx';
import PackageInfoCard from '../../components/complaints/PackageInfoCard.jsx';
import PackageForm from '../../components/forms/PackageForm.jsx';
import { getPackage } from '../../services/foodPackageService.js';
import { updateMyPackage } from '../../services/vendorService.js';
import { formatDate, formatDateTime, errorMessage } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function VendorPackageDetails() {
  const { id } = useParams();
  const { profile } = useAuth();
  const { data: pkg, loading, error, reload } = useAsync(() => getPackage(id), [id]);
  const [editing, setEditing] = useState(false);
  useDocumentTitle(pkg?.product_name || 'Package');

  if (loading && !pkg) return <div className="page-container py-8"><CardSkeleton lines={6} /></div>;
  if (error) return <div className="page-container py-8"><ErrorMessage message={error} onRetry={reload} /></div>;
  if (!pkg) return <div className="page-container py-8"><EmptyState title="Package not found" action={<Button to="/vendor">Back</Button>} /></div>;

  const save = async (values) => {
    try {
      await updateMyPackage(pkg.id, profile.vendor_name, values);
      toast.success('Package updated');
      setEditing(false);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="page-container py-8">
      <Link to="/vendor" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-navy-700">
        <ArrowLeft className="h-4 w-4" /> My packages
      </Link>
      <PageHeader
        title={pkg.product_name}
        subtitle={`Created ${formatDateTime(pkg.created_at)}`}
        actions={
          <>
            <ActiveBadge active={pkg.is_active} />
            <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditing(true)}>Edit details</Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-3 font-semibold text-navy-900">Package information</h2>
          <PackageInfoCard pkg={pkg} verified={false} />
          <p className="mt-3 text-xs text-slate-500">
            Manufactured: {formatDate(pkg.manufacturing_date)}.{' '}
            {pkg.is_active ? 'Passengers can scan this QR code to report problems.' : 'This package was deactivated by the railway administrator.'}
          </p>
        </section>
        <section className="card h-fit p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-navy-900"><QrCode className="h-4 w-4" /> QR code for packaging</h2>
          <QRCodeDisplay pkg={pkg} />
        </section>
      </div>
      <Modal open={editing} onClose={() => setEditing(false)} title="Edit package" size="lg">
        <PackageForm
          lockedVendorName={profile?.vendor_name}
          showActive={false}
          defaultValues={{
            product_name: pkg.product_name,
            station_name: pkg.station_name || '',
            train_number: pkg.train_number || '',
            batch_number: pkg.batch_number,
            manufacturing_date: pkg.manufacturing_date || '',
            expiry_date: pkg.expiry_date || '',
          }}
          onSubmit={save}
        />
      </Modal>
    </div>
  );
}
