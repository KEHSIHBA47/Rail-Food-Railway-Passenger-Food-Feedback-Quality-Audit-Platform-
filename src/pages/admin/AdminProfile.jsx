import { ShieldCheck } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import ProfileForm from '../user/ProfileForm.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { formatDateTime } from '../../utils/formatters.js';

export default function AdminProfile() {
  useDocumentTitle('Admin Profile');
  const { profile, session } = useAuth();
  return (
    <div className="max-w-2xl">
      <PageHeader title="Administrator profile" actions={<Badge color="green"><ShieldCheck className="mr-1 h-3.5 w-3.5" /> Administrator</Badge>} />
      <div className="card p-6">
        <ProfileForm />
      </div>
      <div className="card mt-6 p-6 text-sm text-slate-600">
        <h2 className="mb-2 font-semibold text-navy-900">Session</h2>
        <p>Account created: {formatDateTime(profile?.created_at)}</p>
        <p>Last sign-in: {formatDateTime(session?.user?.last_sign_in_at)}</p>
        <p className="mt-3 text-xs text-slate-500">
          Administrator roles can only be granted from the Supabase dashboard / SQL Editor (see README Step 6). They cannot be selected during registration.
        </p>
      </div>
    </div>
  );
}
