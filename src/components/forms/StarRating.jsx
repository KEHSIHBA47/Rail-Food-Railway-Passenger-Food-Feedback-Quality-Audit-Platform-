import { Star } from 'lucide-react';

const LABELS = ['', 'Very poor', 'Poor', 'Average', 'Good', 'Excellent'];

// Accessible 1-5 rating input (radio group).
export default function StarRating({ value = 0, onChange, error, readOnly = false, size = 'md' }) {
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-8 w-8';
  if (readOnly) {
    return (
      <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className={`${iconSize} ${n <= value ? 'fill-rail-amber text-rail-amber' : 'text-slate-300'}`} />
        ))}
      </span>
    );
  }
  return (
    <div>
      <div role="radiogroup" aria-label="Food rating" className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? 's' : ''} – ${LABELS[n]}`}
            onClick={() => onChange(n)}
            className="rounded p-1 transition hover:scale-110"
          >
            <Star className={`${iconSize} ${n <= value ? 'fill-rail-amber text-rail-amber' : 'text-slate-300'}`} />
          </button>
        ))}
        <span className="ml-2 text-sm text-slate-600">{value ? LABELS[value] : 'Tap to rate'}</span>
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
