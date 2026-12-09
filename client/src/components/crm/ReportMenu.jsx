import { useState } from "react";
import { Button, useToast } from "@/components/ui";
import { downloadReport } from "@/lib/reports";
import { Download, FileSpreadsheet, FileText, ChevronDown } from "lucide-react";

const SECTION_LABELS = {
  leads: "Leads",
  projects: "Projects",
  followups: "Follow-ups",
  clients: "Clients",
  "lost-leads": "Lost Leads",
  finance: "Finance",
  analytics: "Analytics",
  pipeline: "Combined — Pipeline",
  business: "Combined — Business",
  complete: "Complete report (all sections)",
};

/**
 * "Download Report" dropdown. Renders one PDF + one Sheet (CSV) action per
 * requested section. Data is pulled live from the same services as the UI.
 */
export default function ReportMenu({ sections = ["complete"], size = "sm" }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function run(section, format) {
    setBusy(true);
    try {
      await downloadReport({ section, format });
      toast.success(`${SECTION_LABELS[section]} report downloaded (${format.toUpperCase()})`);
    } catch (error) {
      toast.error(error?.message ?? "Failed to generate the report.");
    } finally {
      setBusy(false);
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <Button
        size={size}
        variant="secondary"
        onClick={() => setOpen((value) => !value)}
        disabled={busy}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Download size={14} /> {busy ? "Preparing…" : "Download Report"}
        <ChevronDown size={12} />
      </Button>

      {open ? (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            role="menu"
            className="absolute right-0 z-40 mt-2 w-60 rounded-xl bg-elevated p-1.5 shadow-card ring-1 ring-slate-200/60"
          >
            {sections.map((section) => (
              <div key={section} className="mb-1 last:mb-0">
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {SECTION_LABELS[section]}
                </p>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => run(section, "pdf")}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <FileText size={14} /> PDF
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => run(section, "csv")}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <FileSpreadsheet size={14} /> Sheet (CSV)
                </button>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}