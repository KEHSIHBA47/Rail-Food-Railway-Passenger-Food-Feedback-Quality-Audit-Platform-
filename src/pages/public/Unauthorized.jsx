import { ShieldAlert } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function Unauthorized() {
  useDocumentTitle('Access denied');
  return (
    <div className="page-container max-w-xl py-16">
      <EmptyState
        icon={ShieldAlert}
        title="Access denied"
        message="Your account does not have administrator access. If you are a railway official, ask an existing administrator to grant you the admin role."
        action={
          <div className="flex gap-2">
            <Button to="/">Home</Button>
            <Button to="/admin/login" variant="secondary">Admin login</Button>
          </div>
        }
      />
    </div>
  );
}
