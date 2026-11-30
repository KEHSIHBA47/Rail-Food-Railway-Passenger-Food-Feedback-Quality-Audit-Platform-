import { forwardRef, useId } from 'react';

// Field wrapper with label, hint and error message (accessible).
export function FormField({ label, error, hint, required, htmlFor, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="label">
          {label}
          {required && <span className="ml-0.5 text-rail-red" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p className="mt-1 text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, error, hint, required, className = '', id, ...props }, ref) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <FormField label={label} error={error} hint={hint} required={required} htmlFor={inputId} className={className}>
      <input
        ref={ref}
        id={inputId}
        className={`field ${error ? 'field-error' : ''}`}
        aria-invalid={Boolean(error)}
        {...props}
      />
    </FormField>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, required, className = '', id, rows = 4, ...props }, ref) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <FormField label={label} error={error} hint={hint} required={required} htmlFor={inputId} className={className}>
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        className={`field resize-y ${error ? 'field-error' : ''}`}
        aria-invalid={Boolean(error)}
        {...props}
      />
    </FormField>
  );
});

export const Select = forwardRef(function Select(
  { label, error, hint, required, className = '', id, options = [], placeholder, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <FormField label={label} error={error} hint={hint} required={required} htmlFor={inputId} className={className}>
      <select ref={ref} id={inputId} className={`field ${error ? 'field-error' : ''}`} aria-invalid={Boolean(error)} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FormField>
  );
});

export default Input;
