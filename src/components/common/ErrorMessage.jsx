import { AlertTriangle } from 'lucide-react';
import Button from './Button.jsx';

export default function ErrorMessage({ title = 'Something went wrong', message, onRetry, className = '' }) {
  return (
    <div className={`rounded-xl border border-red-200 bg-red-50 p-4 text-red-800 ${className}`} role="alert">
      <div className="flex gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="flex-1">
          <p className="font-semibold">{title}</p>
          {message && <p className="mt-1 text-sm">{message}</p>}
          {onRetry && (
            <Button size="sm" variant="secondary" className="mt-3" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
