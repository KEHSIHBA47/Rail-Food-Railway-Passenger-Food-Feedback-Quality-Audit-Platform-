import { Link } from 'react-router-dom';
import { TrainFront } from 'lucide-react';

export default function Logo({ to = '/', light = false, subtitle }) {
  return (
    <Link to={to} className="flex items-center gap-2.5">
      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${light ? 'bg-white text-navy-800' : 'bg-navy-800 text-white'}`}>
        <TrainFront className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className={`block text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy-900'}`}>
          Rail<span className="text-rail-amber">Food</span>
        </span>
        {subtitle && <span className={`block text-[11px] ${light ? 'text-navy-200' : 'text-slate-500'}`}>{subtitle}</span>}
      </span>
    </Link>
  );
}
