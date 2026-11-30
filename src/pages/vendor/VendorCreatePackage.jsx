import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import PackageForm from '../../components/forms/PackageForm.jsx';
import { createMyPackage } from '../../services/vendorService.js';
import { errorMessage } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function VendorCreatePackage() {
  useDocumentTitle('New Package');
  const { profile } = useAuth();
  const navigate = useNavigate();

  const onSubmit = async (values) => {
    try {
      const pkg = await createMyPackage(profile.vendor_name, values);
      toast.success('Package created. Download or print its QR code.');
      navigate(`/vendor/packages/${pkg.id}`, { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="page-container max-w-3xl py-8">
      <Link to="/vendor" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-navy-700">
        <ArrowLeft className="h-4 w-4" /> My packages
      </Link>
      <PageHeader title="Create food package" subtitle="A unique, secure QR code is generated automatically for this batch." />
      <div className="card p-6">
        <PackageForm onSubmit={onSubmit} lockedVendorName={profile?.vendor_name} showActive={false} submitLabel="Create package & generate QR" />
      </div>
    </div>
  );
}
