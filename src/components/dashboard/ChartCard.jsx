export default function ChartCard({ title, subtitle, children, empty }) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="font-semibold text-navy-900">{title}</h2>
      {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      <div className="mt-4 h-64">
        {empty ? <div className="flex h-full items-center justify-center text-sm text-slate-400">No data for these filters</div> : children}
      </div>
    </section>
  );
}
