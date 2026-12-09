import { Link } from "react-router-dom";
import { OptionBadge } from "@/components/ui";
import { LEAD_STATUSES, PRIORITIES, findOption } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import { ArrowUpDown, ChevronRight, Trash2, Smartphone } from "lucide-react";

const SORTABLE_COLUMNS = [
  { key: "businessName", label: "Business" },
  { key: "budget", label: "Budget" },
  { key: "createdAt", label: "Added" },
];

/**
 * Lead rows for the leads table.
 * Presentational only — all query state lives in the page component,
 * exactly like a server-driven table will behave.
 */
export default function LeadsTable({ items, sortBy, onSortToggle, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
            {SORTABLE_COLUMNS.map((column) => (
              <th key={column.key} scope="col" className="px-5 py-3 font-medium">
                <button
                  type="button"
                  onClick={() => onSortToggle(column.key)}
                  className={`inline-flex items-center gap-1 hover:text-slate-600 ${
                    sortBy === column.key ? "text-brand-600" : ""
                  }`}
                  aria-label={`Sort by ${column.label}`}
                >
                  {column.label}
                  <ArrowUpDown size={12} aria-hidden="true" />
                </button>
              </th>
            ))}
            <th scope="col" className="px-5 py-3 font-medium">Priority</th>
            <th scope="col" className="px-5 py-3 font-medium">Status</th>
            <th scope="col" className="px-5 py-3 font-medium">Next follow-up</th>
            <th scope="col" className="sr-only px-5 py-3 font-medium">Open</th>
            <th scope="col" className="px-5 py-3 font-medium">Contact</th>
          </tr>
        </thead>
        <tbody>
          {items.map((lead) => {
            const nextFollowUp = lead.nextFollowUpAt
              ? new Date(lead.nextFollowUpAt)
              : null;
            const isOverdue = nextFollowUp && nextFollowUp < new Date();
            const priorityLabel =
              findOption(PRIORITIES, lead.priority)?.label ?? lead.priority;

            return (
              <tr
                key={lead.id}
                className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60"
              >
                <td className="px-5 py-3.5">
                  <Link
                    to={`/leads/${lead.id}`}
                    className="font-medium text-slate-900 hover:text-brand-600"
                  >
                    {lead.businessName}
                  </Link>
                  <p className="text-xs text-slate-400">
                    {priorityLabel} · {lead.location || "—"}
                  </p>
                </td>
                <td className="tabular-nums px-5 py-3.5 text-slate-700">
                  {formatCurrency(lead.budget)}
                </td>
                <td className="px-5 py-3.5 text-slate-500">
                  {formatDate(lead.createdAt)}
                </td>
                <td className="px-5 py-3.5">
                  <OptionBadge options={PRIORITIES} value={lead.priority} />
                </td>
                <td className="px-5 py-3.5">
                  <OptionBadge options={LEAD_STATUSES} value={lead.status} />
                </td>
                <td className="px-5 py-3.5 text-xs">
                  {nextFollowUp ? (
                    <span
                      className={
                        isOverdue
                          ? "font-medium text-rose-600"
                          : nextFollowUp.toDateString() === new Date().toDateString()
                            ? "font-medium text-amber-600"
                            : "text-slate-500"
                      }
                    >
                      {formatDate(nextFollowUp.toISOString())}
                    </span>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-600 tabular-nums">
                      {lead.phone || "—"}
                    </span>
                    {lead.phone ? (
                      <a
                        href={`https://wa.me/${String(lead.phone).replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp ${lead.businessName}`}
                        className="inline-flex rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Smartphone size={14} aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </td>
                <td className="px-5 py-3.5 text-right">
                  <div className="inline-flex items-center gap-1">
                    <Link
                      to={`/leads/${lead.id}`}
                      aria-label={`Open ${lead.businessName}`}
                      className="inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                    {onDelete ? (
                      <button
                        type="button"
                        onClick={() => onDelete(lead)}
                        aria-label={`Delete ${lead.businessName}`}
                        className="inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-600"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
