import { cn } from "@/lib/utils";

/** White surface card — the base container of the whole dashboard. */
export default function Card({ className, children, ...rest }) {
  return (
    <section
      className={cn(
        "rounded-card bg-surface ring-1 ring-slate-200/60",
        className
      )}
      {...rest}
    >
      {children}
    </section>
  );
}

/** Standard card header row: title + optional description + right-side actions. */
export function CardHeader({ title, description, actions, className }) {
  return (
    <header
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4",
        className
      )}
    >
      <div>
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Card body with consistent padding. */
export function CardBody({ className, children }) {
  return <div className={cn("p-5", className)}>{children}</div>;
}
