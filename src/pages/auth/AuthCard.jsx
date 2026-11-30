// Shared wrapper for login/register pages.
export default function AuthCard({ icon: Icon, title, subtitle, children, footer }) {
  return (
    <div className="page-container flex max-w-md flex-col py-10 sm:py-16">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 text-center">
          {Icon && (
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50">
              <Icon className="h-6 w-6 text-navy-700" />
            </span>
          )}
          <h1 className="mt-3 text-2xl font-bold text-navy-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {children}
      </div>
      {footer && <div className="mt-4 text-center text-sm text-slate-600">{footer}</div>}
    </div>
  );
}
