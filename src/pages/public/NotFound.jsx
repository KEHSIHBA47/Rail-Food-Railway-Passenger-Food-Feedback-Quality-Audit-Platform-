import { MapPinOff } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="page-container max-w-xl py-16">
      <EmptyState
        icon={MapPinOff}
        title="Wrong platform!"
        message="The page you are looking for does not exist."
        action={<Button to="/">Back to home</Button>}
      />
    </div>
  );
}
