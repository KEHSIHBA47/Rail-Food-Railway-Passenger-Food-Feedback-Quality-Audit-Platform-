import { Package, Store, Hash, MapPin, TrainFront, CalendarDays, ShieldCheck } from 'lucide-react';
import { formatDate } from '../../utils/formatters.js';

// Read-only, server-verified package information.
export default function PackageInfoCard({ pkg, verified = true }) {
  const rows = [
    { icon: Package, label: 'Food product', value: pkg.product_name },
    { icon: Store, label: 'Food vendor', value: pkg.vendor_name },
    { icon: Hash, label: 'Batch number', value: pkg.batch_number },
    { icon: Hash, label: 'Package ID', value: pkg.id ? `${pkg.id.slice(0, 8).toUpperCase()}` : '—' },
    { icon: MapPin, label: 'Station', value: pkg.station_name || '—' },
    { icon: TrainFront, label: 'Train', value: pkg.train_number || '—' },
    { icon: CalendarDays, label: 'Expiry date', value: pkg.expiry_date ? formatDate(pkg.expiry_date) : '—' },
  ];
  return (
    <div className="rounded-xl border border-navy-100 bg-navy-50/60 p-4">
      {verified && (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">
          <ShieldCheck className="h-4 w-4" /> Authorized package verified
        </p>
      )}
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-start gap-2 text-sm">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-navy-500" aria-hidden="true" />
            <dt className="w-28 shrink-0 text-slate-500">{label}</dt>
            <dd className="font-medium text-navy-900">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
