import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  PageHeader,
  Card,
  CardHeader,
  Badge,
  Button,
  Input,
  Select,
  EmptyState,
} from "@/components/ui";
import { listProjects } from "@/services";
import { formatCurrency } from "@/lib/utils";
import { usePageTitle } from "@/lib/hooks";
import ReportMenu from "@/components/crm/ReportMenu";
import ResetDataButton from "@/components/crm/ResetDataButton";
import { Wallet, Search, RotateCcw, Eye, ArrowUpRight, ArrowDownRight } from "lucide-react";

export default function Finance() {
  usePageTitle("Finance");

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");

  function loadFinanceData() {
    setLoading(true);
    listProjects()
      .then((data) => {
        setProjects(data || []);
        setError(null);
      })
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadFinanceData();
  }, []);

  function resetFilters() {
    setSearch("");
    setPaymentStatusFilter("all");
  }

  const approvedProjects = projects.filter((p) => p.approvalStatus === "approved");

  const totals = approvedProjects.reduce(
    (acc, p) => {
      const fin = p.financials || {};
      return {
        totalValue: acc.totalValue + (fin.finalAgreedPrice || 0),
        received: acc.received + (fin.totalPaid || 0),
        pending: acc.pending + (fin.pendingAmount || 0),
        expenses: acc.expenses + (fin.totalExpenses || 0),
        expectedProfit: acc.expectedProfit + (fin.expectedProfit || 0),
        realizedProfit: acc.realizedProfit + (fin.realizedProfit || 0),
      };
    },
    { totalValue: 0, received: 0, pending: 0, expenses: 0, expectedProfit: 0, realizedProfit: 0 }
  );

  const filteredProjects = approvedProjects.filter((p) => {
    if (paymentStatusFilter !== "all" && p.paymentStatus !== paymentStatusFilter) return false;
    if (search.trim()) {
      const term = search.toLowerCase();
      const matchName = p.projectName.toLowerCase().includes(term);
      const matchBusiness = p.businessName.toLowerCase().includes(term);
      if (!matchName && !matchBusiness) return false;
    }
    return true;
  });

  const summaryCards = [
    { label: "Total Project Value", value: formatCurrency(totals.totalValue), accent: "text-slate-900", hint: "Approved deals" },
    { label: "Amount Received", value: formatCurrency(totals.received), accent: "text-emerald-600", hint: "Collected revenue" },
    { label: "Pending Payments", value: formatCurrency(totals.pending), accent: "text-amber-600", hint: "Outstanding balance" },
    { label: "Total Expenses", value: formatCurrency(totals.expenses), accent: "text-rose-600", hint: "Project costs" },
    { label: "Expected Profit", value: formatCurrency(totals.expectedProfit), accent: "text-indigo-600", hint: "Agreed - Expenses" },
    { label: "Realized Profit", value: formatCurrency(totals.realizedProfit), accent: "text-brand-600", hint: "Received - Expenses" },
  ];

  if (loading) {
    return (
      <Card className="p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-1/4 rounded bg-slate-100" />
          <div className="h-20 rounded bg-slate-100" />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-8 text-center text-rose-600">
        <h2 className="text-sm font-semibold">Couldn't load finance data</h2>
        <p className="mt-1 text-xs text-slate-500">{error.message}</p>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        title="Finance & Profit Management"
        description="Comprehensive tracking of revenues, itemized payments, expenses, expected profit, and realized profit."
        actions={
          <div className="flex items-center gap-2">
            <ReportMenu sections={["finance", "business", "complete"]} />
            <ResetDataButton onReset={() => window.location.reload()} />
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {summaryCards.map((card) => (
          <Card key={card.label} className="p-4">
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`mt-1.5 text-lg font-bold tabular-nums ${card.accent}`}>{card.value}</p>
            <span className="text-[10px] text-slate-400">{card.hint}</span>
          </Card>
        ))}
      </div>

      {/* Search & Filter Bar */}
      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search project or client..."
                className="pl-9 text-xs"
              />
            </div>

            <Select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="text-xs"
            >
              <option value="all">All Payment Statuses</option>
              <option value="unpaid">Unpaid</option>
              <option value="partially_paid">Partially Paid</option>
              <option value="fully_paid">Fully Paid</option>
              <option value="overdue">Overdue</option>
            </Select>
          </div>

          <Button variant="secondary" size="sm" onClick={resetFilters}>
            <RotateCcw size={14} /> Reset Filters
          </Button>
        </div>
      </Card>

      {/* Projects Financial Breakdown */}
      <Card>
        <CardHeader
          title="Project Financial Records"
          description="Realized Profit = Received − Expenses · Expected Profit = Final Price − Expenses"
        />
        {filteredProjects.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No financial records found"
            description="Approve project opportunities to track revenues, payments, expenses, and profit."
          />
        ) : (
          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase tracking-wide">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Project Name</th>
                  <th scope="col" className="px-4 py-3 font-medium">Client</th>
                  <th scope="col" className="px-4 py-3 font-medium">Agreed Price</th>
                  <th scope="col" className="px-4 py-3 font-medium">Received</th>
                  <th scope="col" className="px-4 py-3 font-medium">Pending</th>
                  <th scope="col" className="px-4 py-3 font-medium">Expenses</th>
                  <th scope="col" className="px-4 py-3 font-medium">Expected Profit</th>
                  <th scope="col" className="px-4 py-3 font-medium">Realized Profit</th>
                  <th scope="col" className="px-4 py-3 font-medium">Payment Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.map((p) => {
                  const fin = p.financials || {};
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        <Link to={`/projects/${p.id}`} className="hover:text-brand-600">
                          {p.projectName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{p.businessName}</td>
                      <td className="px-4 py-3 font-medium tabular-nums text-slate-900">{formatCurrency(fin.finalAgreedPrice || 0)}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-emerald-600">{formatCurrency(fin.totalPaid || 0)}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-amber-600">{formatCurrency(fin.pendingAmount || 0)}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-rose-600">{formatCurrency(fin.totalExpenses || 0)}</td>
                      <td className="px-4 py-3 font-medium tabular-nums text-indigo-600">{formatCurrency(fin.expectedProfit || 0)}</td>
                      <td className="px-4 py-3 font-bold tabular-nums text-brand-600">{formatCurrency(fin.realizedProfit || 0)}</td>
                      <td className="px-4 py-3">
                        <Badge
                          color={
                            p.paymentStatus === "fully_paid"
                              ? "emerald"
                              : p.paymentStatus === "partially_paid"
                              ? "amber"
                              : p.paymentStatus === "overdue"
                              ? "rose"
                              : "slate"
                          }
                        >
                          {p.paymentStatus.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/projects/${p.id}`}>
                          <Button size="xs" variant="secondary">
                            <Eye size={12} /> View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
