import { cn } from "@/lib/utils";

/** Loading placeholder with a gentle pulse; sized like the content it replaces. */
export default function Skeleton({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-slate-200/70", className)}
    />
  );
}

/** Standard skeleton for a KPI stat card. */
export function StatSkeleton() {
  return (
    <div className="rounded-card bg-surface p-5 shadow-card ring-1 ring-slate-200/60">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-3 h-7 w-32" />
      <Skeleton className="mt-2 h-3 w-20" />
    </div>
  );
}

/** Standard skeleton for table rows. */
export function TableRowsSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3 p-5" role="status" aria-label="Loading data">
      {Array.from({ length: rows }, (_, index) => (
        // Layout-only placeholders; keys are stable row indexes.
        <Skeleton key={index} className="h-10 w-full" />
      ))}
    </div>
  );
}
