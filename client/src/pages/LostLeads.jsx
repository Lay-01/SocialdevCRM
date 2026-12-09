import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  PageHeader,
  Card,
  CardHeader,
  Badge,
  EmptyState,
} from "@/components/ui";
import { listLeads } from "@/services";
import { LOST_REASONS, LEAD_SOURCES } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import { usePageTitle } from "@/lib/hooks";
import { UserX } from "lucide-react";
import ReportMenu from "@/components/crm/ReportMenu";
import ResetDataButton from "@/components/crm/ResetDataButton";

/**
 * Closed-lost archive: reason + custom notes + full history preserved.
 * Data comes through the same leads query API (status=lost).
 */
export default function LostLeads() {
  usePageTitle("Lost Leads");

  const [lostLeads, setLostLeads] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    listLeads({ status: "lost", pageSize: 100 })
      .then((result) => {
        if (!cancelled) setLostLeads(result.items);
      })
      .catch((cause) => {
        if (!cancelled) setError(cause);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <Card className="p-8 text-center">
        <h2 className="text-sm font-semibold text-slate-900">Couldn't load lost leads</h2>
        <p className="mt-1 text-sm text-slate-500">{error.message}</p>
      </Card>
    );
  }

  if (!lostLeads) {
    return (
      <Card>
        <div className="animate-pulse space-y-3 p-5" role="status" aria-label="Loading lost leads">
          {[0, 1].map((index) => (
            <div key={index} className="h-12 rounded-lg bg-slate-100" />
          ))}
        </div>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        title="Lost Leads"
        description={`${lostLeads.length} ${lostLeads.length === 1 ? "deal" : "deals"} closed-lost · history preserved`}
        actions={
          <div className="flex items-center gap-2">
            <ReportMenu sections={["lost-leads", "pipeline", "complete"]} />
            <ResetDataButton onReset={() => window.location.reload()} />
          </div>
        }
      />

      {lostLeads.length === 0 ? (
        <Card>
          <EmptyState
            icon={UserX}
            title="No lost leads"
            description="When a lead is marked Lost (with a reason), it moves here while keeping its full activity history."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {lostLeads.map((lead) => (
            <Card key={lead.id}>
              <CardHeader
                title={
                  <Link to={`/leads/${lead.id}`} className="hover:text-brand-600">
                    {lead.businessName}
                  </Link>
                }
                description={`${lead.contactPerson} · ${
                  LEAD_SOURCES.find((source) => source.value === lead.source)?.label ?? lead.source
                }`}
                actions={<span className="tabular-nums text-sm text-slate-500">{formatCurrency(lead.budget)}</span>}
              />
              <div className="space-y-2 px-5 py-4 text-sm">
                <p>
                  <span className="text-xs uppercase tracking-wide text-slate-400">Reason: </span>
                  <Badge color="rose">
                    {LOST_REASONS.find((reason) => reason.value === lead.lostReason)?.label ??
                      lead.lostReason ??
                      "Unspecified"}
                  </Badge>
                </p>
                {lead.lostNotes ? (
                  <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    {lead.lostNotes}
                  </p>
                ) : null}
                <p className="text-xs text-slate-400">Added {formatDate(lead.createdAt)}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

