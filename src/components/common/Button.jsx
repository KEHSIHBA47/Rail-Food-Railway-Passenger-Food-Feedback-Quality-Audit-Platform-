import { Link } from 'react-router-dom';
import Spinner from './Spinner.jsx';

const VARIANTS = {
  primary: 'bg-navy-800 text-white hover:bg-navy-700 focus-visible:ring-navy-400',
  secondary: 'bg-white text-navy-800 border border-slate-300 hover:bg-slate-50',
  accent: 'bg-rail-amber text-navy-950 hover:brightness-95',
  danger: 'bg-rail-red text-white hover:brightness-110',
  success: 'bg-rail-green text-white hover:brightness-110',
  ghost: 'text-navy-700 hover:bg-navy-50',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-6 py-3 text-base',
};

/**
 * Reusable button. Pass `to` to render a router link, `loading` to show a spinner
 * and disable the button (prevents double submissions).
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon: Icon,
  to,
  href,
  className = '',
  type = 'button',
  ...props
}) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition
    disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

  const content = (
    <>
      {loading ? <Spinner size="sm" /> : Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
      {children}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {content}
      </a>
    );
  }
  return (
    <button type={type} className={classes} disabled={disabled || loading} {...props}>
      {content}
    </button>
  );
}
