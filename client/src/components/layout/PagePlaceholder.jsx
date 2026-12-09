/**
 * Shared scaffold for screens whose data layer arrives in Phase 3.
 * Guarantees every route has consistent semantics and an honest empty state.
 */
export default function PagePlaceholder({ icon: Icon, message, hint }) {
  return (
    <section className="rounded-card bg-surface shadow-card ring-1 ring-slate-200/60">
      <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
        {Icon ? (
          <div className="mb-4 rounded-full bg-brand-50 p-3 text-brand-500" aria-hidden="true">
            <Icon size={26} />
          </div>
        ) : null}
        <h2 className="text-sm font-semibold text-slate-900">{message}</h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">{hint}</p>
      </div>
    </section>
  );
}
