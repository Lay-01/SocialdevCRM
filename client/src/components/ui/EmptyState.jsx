/**
 * Explains *what* is empty and *what to do next* — never leave blank panels.
 * Render an icon (lucide component), a message, and an optional CTA.
 */
export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon ? (
        <div className="mb-4 rounded-full bg-slate-100 p-3 text-slate-400" aria-hidden="true">
          <Icon size={24} />
        </div>
      ) : null}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
