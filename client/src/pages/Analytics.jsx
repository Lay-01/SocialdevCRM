import { useEffect, useState } from "react";
import { PageHeader, Card, CardHeader, Select, Badge } from "@/components/ui";
import { getAnalytics } from "@/services";
import { SERVICES, LEAD_SOURCES, findOption } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { usePageTitle } from "@/lib/hooks";
import ReportMenu from "@/components/crm/ReportMenu";
import ResetDataButton from "@/components/crm/ResetDataButton";

const PERIODS = [
  { value: "", label: "All time" },
  { value: "1", label: "Today" },
  { value: "7", label: "This Week" },
  { value: "30", label: "This Month" },
  { value: "60", label: "Last Month" },
  { value: "90", label: "This Quarter" },
  { value: "365", label: "This Year" },
];

/** Analytics: lead, financial, service and source metrics for a date range. */
export default function Analytics() {
  usePageTitle("Analytics");

  const [periodDays, setPeriodDays] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getAnalytics({ periodDays: periodDays ? Number(periodDays) : null })
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((cause) => {
        if (!cancelled) setError(cause);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [periodDays]);

  if (error) {
    return (
      <Card className="p-8 text-center">
        <h2 className="text-sm font-semibold text-slate-900">Couldn't load analytics</h2>
        <p className="mt-1 text-sm text-slate-500">{error.message}</p>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Lead, financial and service performance."
        actions={
          <div className="flex items-center gap-2">
            <div className="w-44">
              <Select
                label="Date range"
                hideLabel
                value={periodDays}
                onChange={(event) => setPeriodDays(event.target.value)}
                options={PERIODS}
              />
            </div>
            <ReportMenu sections={["analytics", "business", "complete"]} />
            <ResetDataButton onReset={() => window.location.reload()} />
          </div>
        }
      />

      {loading || !data ? (
        <Card>
          <div className="animate-pulse space-y-3 p-5" role="status" aria-label="Loading analytics">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-10 rounded-lg bg-slate-100" />
            ))}
          </div>
        </Card>
      ) : (
        <>
          {/* Lead metrics */}
          <section aria-label="Lead metrics">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Leads
            </h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              {[
                { label: "Total Leads", value: data.leadMetrics.total },
                { label: "Won", value: data.leadMetrics.won },
                { label: "Lost", value: data.leadMetrics.lost },
                { label: "Conversion Rate", value: `${data.leadMetrics.conversionRate}%` },
                { label: "Response Rate", value: `${data.leadMetrics.responseRate}%` },
              ].map((kpi) => (
                <Card key={kpi.label} className="p-4">
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className="mt-1.5 text-lg font-semibold tabular-nums text-slate-900">
                    {kpi.value}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          {/* Financial metrics */}
          <section aria-label="Financial metrics">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Money
            </h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                { label: "Revenue", value: formatCurrency(data.financialMetrics.revenue), accent: "text-emerald-600" },
                { label: "Pending", value: formatCurrency(data.financialMetrics.pending), accent: "text-amber-600" },
                { label: "Expenses", value: formatCurrency(data.financialMetrics.expenses), accent: "text-slate-900" },
                {
                  label: "Net Profit",
                  value: formatCurrency(data.financialMetrics.netProfit),
                  accent: data.financialMetrics.netProfit >= 0 ? "text-emerald-600" : "text-rose-600",
                },
              ].map((kpi) => (
                <Card key={kpi.label} className="p-4">
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className={`mt-1.5 text-lg font-semibold tabular-nums ${kpi.accent}`}>
                    {kpi.value}
                  </p>
                </Card>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Average deal size:{" "}
              <span className="font-medium tabular-nums text-slate-600">
                {formatCurrency(data.financialMetrics.avgDealValue)}
              </span>
            </p>
          </section>

          {/* Service & source rollups */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[
              { title: "Performance by service", rows: data.byService, lookup: SERVICES },
              { title: "Performance by source", rows: data.bySource, lookup: LEAD_SOURCES },
            ].map((table) => (
              <Card key={table.title}>
                <CardHeader title={table.title} />
                {table.rows.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-slate-400">
                    No data in this period.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                          <th scope="col" className="px-5 py-3 font-medium">Name</th>
                          <th scope="col" className="px-5 py-3 font-medium">Leads</th>
                          <th scope="col" className="px-5 py-3 font-medium">Won</th>
                          <th scope="col" className="px-5 py-3 font-medium">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map((row) => (
                          <tr key={row.name} className="border-b border-slate-50 last:border-0">
                            <td className="px-5 py-3 text-slate-700">
                              {findOption(table.lookup, row.name)?.label ?? row.name}
                            </td>
                            <td className="tabular-nums px-5 py-3">{row.leads}</td>
                            <td className="px-5 py-3">
                              {row.won > 0 ? <Badge color="emerald">{row.won}</Badge> : "—"}
                            </td>
                            <td className="tabular-nums px-5 py-3 text-slate-700">
                              {row.revenue > 0 ? formatCurrency(row.revenue) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}

