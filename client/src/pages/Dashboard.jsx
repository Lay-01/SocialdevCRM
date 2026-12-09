import { useEffect, useState, Suspense, lazy } from "react";
import { Link } from "react-router-dom";
import { Plus, ArrowRight, RotateCcw } from "lucide-react";
import { usePermissions } from "@/lib/permissions";
import {
  PageHeader,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  StatSkeleton,
  useToast,
  LoadingSpinner,
} from "@/components/ui";
import { getDashboardMetrics, resetAllData } from "@/services";
import { formatCurrency } from "@/lib/utils";
import { usePageTitle } from "@/lib/hooks";

const LeadsOverTimeChart = lazy(() => import("@/components/crm/DashboardCharts").then((m) => ({ default: m.LeadsOverTimeChart })));
const RevenueChart = lazy(() => import("@/components/crm/DashboardCharts").then((m) => ({ default: m.RevenueChart })));

function ChartWrapper({ children }) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      {children}
    </Suspense>
  );
}

export default function Dashboard() {
  usePageTitle("Dashboard");
  const toast = useToast();
  const { can, isOwner } = usePermissions();
  const [metrics, setMetrics] = useState(null);
  const [error, setError] = useState(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetting, setResetting] = useState(false);

  const fetchMetrics = async () => {
    try {
      const result = await getDashboardMetrics();
      setMetrics(result);
    } catch (cause) {
      setError(cause);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  async function handleConfirmReset() {
    setResetting(true);
    try {
      await resetAllData();
      await fetchMetrics();
      toast.success("CRM data reset complete.");
    } catch (cause) {
      toast.error(cause.message ?? "Could not reset CRM data.");
    } finally {
      setResetting(false);
    }
  }

  if (error) {
    return (
      <Card className="p-8 text-center text-slate-900">
        <h2 className="text-sm font-semibold">Couldn't load dashboard metrics</h2>
        <p className="mt-1 text-xs text-slate-500">{error.message}</p>
      </Card>
    );
  }

  const proj = metrics?.projectCounts || {};
  const fu = metrics?.followUpCounts || {};
  const fin = metrics?.finance || {};

  return (
    <>
      <PageHeader
        title="CRM Dashboard"
        description="Master business lifecycle overview across leads, projects, follow-ups, payments, and profit."
        actions={
          <div className="flex items-center gap-2">
            {isOwner && (
              <Button type="button" variant="secondary" onClick={() => setShowResetModal(true)}>
                <RotateCcw size={16} /> Reset Data
              </Button>
            )}
            {can("projects", "write") && (
              <Link to="/projects">
                <Button type="button" variant="secondary">
                  <Plus size={16} /> New Project
                </Button>
              </Link>
            )}
            {can("leads", "write") && (
              <Link to="/leads/new">
                <Button type="button">
                  <Plus size={16} /> Add Lead
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {!metrics ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <StatSkeleton key={index} />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Follow-up Reminders Banner */}
          {can("follow_ups", "read") && (
          <section aria-label="Follow-ups status">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Follow-ups Pipeline
              </h2>
              <Link to="/follow-ups" className="text-xs font-medium text-brand-600 hover:underline inline-flex items-center gap-1">
                View All Follow-ups <ArrowRight size={12} />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Link to="/follow-ups?tab=today" className="block">
                <Card className="p-4 transition-colors hover:border-slate-300">
                  <p className="text-xs font-medium text-slate-500">Due Today</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{fu.today || 0}</p>
                </Card>
              </Link>

              <Link to="/follow-ups?tab=overdue" className="block">
                <Card className="p-4 transition-colors hover:border-slate-300">
                  <p className="text-xs font-medium text-slate-500">Overdue</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{fu.overdue || 0}</p>
                </Card>
              </Link>

              <Link to="/follow-ups?tab=upcoming" className="block">
                <Card className="p-4 transition-colors hover:border-slate-300">
                  <p className="text-xs font-medium text-slate-500">Upcoming</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{fu.upcoming || 0}</p>
                </Card>
              </Link>

              <Link to="/follow-ups?tab=completed" className="block">
                <Card className="p-4 transition-colors hover:border-slate-300">
                  <p className="text-xs font-medium text-slate-500">Completed</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{fu.completed || 0}</p>
                </Card>
              </Link>
            </div>
          </section>
          )}

          {/* Project Metrics */}
          {can("projects", "read") && (
          <section aria-label="Project metrics">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Project Lifecycle
              </h2>
              <Link to="/projects" className="text-xs font-medium text-brand-600 hover:underline inline-flex items-center gap-1">
                View Projects <ArrowRight size={12} />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
              <Link to="/projects?section=pending_approval" className="block">
                <Card className="p-4 hover:border-brand-300">
                  <p className="text-xs font-medium text-slate-500">Pending Approval</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{proj.pendingApproval || 0}</p>
                </Card>
              </Link>

              <Link to="/projects?section=approved" className="block">
                <Card className="p-4 hover:border-brand-300">
                  <p className="text-xs font-medium text-slate-500">Approved</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{proj.approved || 0}</p>
                </Card>
              </Link>

              <Link to="/projects?section=active" className="block">
                <Card className="p-4 hover:border-brand-300">
                  <p className="text-xs font-medium text-slate-500">Active Execution</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{proj.active || 0}</p>
                </Card>
              </Link>

              <Link to="/projects?section=completed" className="block">
                <Card className="p-4 hover:border-brand-300">
                  <p className="text-xs font-medium text-slate-500">Completed</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{proj.completed || 0}</p>
                </Card>
              </Link>

              <Link to="/projects?section=rejected" className="block">
                <Card className="p-4 hover:border-brand-300">
                  <p className="text-xs font-medium text-slate-500">Rejected</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{proj.rejected || 0}</p>
                </Card>
              </Link>

              <Link to="/projects?section=cancelled" className="block">
                <Card className="p-4 hover:border-brand-300">
                  <p className="text-xs font-medium text-slate-500">Cancelled</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{proj.cancelled || 0}</p>
                </Card>
              </Link>
            </div>
          </section>
          )}

          {/* Financial Overview */}
          {(can("finance", "read") || can("payments", "read")) && (
          <section aria-label="Financial overview">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Financial Summary
              </h2>
              <Link to="/finance" className="text-xs font-medium text-brand-600 hover:underline inline-flex items-center gap-1">
                View Financial Breakdown <ArrowRight size={12} />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
              <Card className="p-4">
                <p className="text-xs font-medium text-slate-500">Project Value</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatCurrency(fin.totalValue || 0)}</p>
              </Card>

              <Card className="p-4">
                <p className="text-xs font-medium text-slate-500">Amount Received</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatCurrency(fin.revenue || 0)}</p>
              </Card>

              <Card className="p-4">
                <p className="text-xs font-medium text-slate-500">Pending Amount</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatCurrency(fin.pending || 0)}</p>
              </Card>

              <Card className="p-4">
                <p className="text-xs font-medium text-slate-500">Total Expenses</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatCurrency(fin.expenses || 0)}</p>
              </Card>

              <Card className="p-4">
                <p className="text-xs font-medium text-slate-500">Expected Profit</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatCurrency(fin.expectedProfit || 0)}</p>
              </Card>

              <Card className="p-4">
                <p className="text-xs font-medium text-slate-500">Realized Profit</p>
                <p className="mt-1 text-lg font-bold text-brand-600">{formatCurrency(fin.realizedProfit || 0)}</p>
              </Card>
            </div>
          </section>
          )}

          {/* Lead Funnel */}
          {can("leads", "read") && (
          <section aria-label="Lead funnel">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Lead Funnel
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-8">
              {[
                { label: "Total Leads", val: metrics.counts.total, link: "/leads" },
                { label: "New", val: metrics.counts.new, link: "/leads?status=new" },
                { label: "Contacted", val: metrics.counts.contacted, link: "/leads?status=contacted" },
                { label: "Follow-up", val: metrics.counts.followUp, link: "/follow-ups" },
                { label: "Negotiation", val: metrics.counts.negotiation, link: "/leads?status=negotiation" },
                { label: "Won", val: metrics.counts.won, link: "/clients" },
                { label: "Lost", val: metrics.counts.lost, link: "/lost-leads" },
                { label: "Conversion", val: `${metrics.conversionRate}%`, link: "/analytics" },
              ].map((item) => (
                <Link key={item.label} to={item.link} className="block">
                  <Card className="p-3 text-center hover:border-brand-300">
                    <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
                    <p className="mt-1 text-lg font-semibold text-slate-900">{item.val}</p>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
          )}

          {/* Charts */}
          {(can("leads", "read") || can("finance", "read") || can("payments", "read")) && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Leads Over Time" description="New leads per month" />
              <div className="p-4">
                <ChartWrapper>
                  <LeadsOverTimeChart data={metrics.charts?.months || []} />
                </ChartWrapper>
              </div>
            </Card>

            <Card>
              <CardHeader title="Revenue Over Time" description="Payments received per month" />
              <div className="p-4">
                <ChartWrapper>
                  <RevenueChart data={metrics.charts?.months || []} />
                </ChartWrapper>
              </div>
            </Card>
          </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={showResetModal}
        onClose={() => setShowResetModal(false)}
        onConfirm={handleConfirmReset}
        title="Reset all CRM data?"
        message="This clears every lead, client, project, follow-up, payment, and expense. This cannot be undone."
        confirmLabel={resetting ? "Resetting…" : "Reset Everything"}
        danger
      />
    </>
  );
}
