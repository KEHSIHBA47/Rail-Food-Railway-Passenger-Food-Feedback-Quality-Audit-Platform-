import PageHeader from '../../components/common/PageHeader.jsx';
import ProfileForm from './ProfileForm.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { formatDate } from '../../utils/formatters.js';

export default function Profile() {
  useDocumentTitle('My Profile');
  const { profile } = useAuth();
  return (
    <div className="page-container max-w-2xl py-8">
      <PageHeader title="My profile" subtitle={`Member since ${formatDate(profile?.created_at)}`} actions={<Badge color={profile?.role === 'vendor' ? 'amber' : 'blue'}>{profile?.role === 'vendor' ? `Vendor · ${profile.vendor_name}` : 'Passenger'}</Badge>} />
      <div className="card p-6">
        <ProfileForm />
      </div>
    </div>
  );
}
