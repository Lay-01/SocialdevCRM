import { formatDate } from "@/lib/utils";

/**
 * Vertical activity timeline for a lead/client.
 * Entries render newest-first; plain text only (XSS-safe by construction).
 */
export default function ActivityTimeline({ activities }) {
  const sorted = [...activities].sort((a, b) => new Date(b.at) - new Date(a.at));

  if (sorted.length === 0) {
    return (
      <p className="px-5 py-6 text-sm text-slate-400">
        No activity yet — notes, calls and status changes will appear here.
      </p>
    );
  }

  return (
    <ol className="space-y-0 px-5 py-4">
      {sorted.map((entry, index) => (
        <li key={entry.id} className="relative flex gap-3 pb-5 last:pb-1">
          {/* Timeline rail */}
          {index < sorted.length - 1 ? (
            <span
              aria-hidden="true"
              className="absolute left-[5px] top-4 h-full w-px bg-slate-200"
            />
          ) : null}
          <span
            aria-hidden="true"
            className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-500 ring-4 ring-brand-50"
          />
          <div className="min-w-0">
            <p className="text-sm text-slate-700">{entry.message}</p>
            <time dateTime={entry.at} className="text-xs text-slate-400">
              {formatDate(entry.at)}
            </time>
          </div>
        </li>
      ))}
    </ol>
  );
}
