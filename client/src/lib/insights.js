import { getAssistantInsights } from "@/services";
import { LEAD_STATUSES } from "./constants";

/**
 * CRM Assistant data layer.
 * READ-ONLY: pulls aggregate data from the authenticated, rate-limited
 * assistant endpoint (which reuses the existing metrics service). No writes,
 * no full records, no sensitive financial details.
 */

const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

export async function loadInsights() {
  const data = await getAssistantInsights();

  const leads = data.leads || {};
  const projects = data.projects || {};
  const finance = data.finance || {};

  const won = num(leads.won);
  const lost = num(leads.lost);
  const decided = won + lost;
  const conversionRate =
    data.conversionRate ?? (decided > 0 ? Math.round((won / decided) * 100) : 0);

  const leadDistribution = LEAD_STATUSES.map((status) => {
    const key =
      status.value === "follow_up" ? "followUp" : status.value === "new" ? "new" : status.value;
    return { label: status.label, value: num(leads[key]) };
  });

  const projectDistribution = [
    { label: "Pending Approval", value: num(projects.pendingApproval) },
    { label: "Approved", value: num(projects.approved) },
    { label: "Active Execution", value: num(projects.active) },
    { label: "Completed", value: num(projects.completed) },
    { label: "Rejected", value: num(projects.rejected) },
    { label: "Cancelled", value: num(projects.cancelled) },
  ];

  return {
    generatedAt: data.generatedAt ? new Date(data.generatedAt) : new Date(),
    leads: {
      total: num(leads.total),
      new: num(leads.new),
      contacted: num(leads.contacted),
      followUp: num(leads.followUp),
      negotiation: num(leads.negotiation),
      won,
      lost,
      pending: num(leads.contacted) + num(leads.followUp) + num(leads.negotiation),
      conversionRate,
      distribution: leadDistribution,
    },
    projects: {
      pendingApproval: num(projects.pendingApproval),
      approved: num(projects.approved),
      active: num(projects.active),
      completed: num(projects.completed),
      rejected: num(projects.rejected),
      cancelled: num(projects.cancelled),
      total:
        num(projects.pendingApproval) +
        num(projects.approved) +
        num(projects.rejected) +
        num(projects.cancelled),
      distribution: projectDistribution,
    },
    finance: {
      totalValue: num(finance.totalValue),
      revenue: num(finance.revenue),
      pending: num(finance.pending),
      expenses: num(finance.expenses),
      expectedProfit: num(finance.expectedProfit),
      netProfit: num(finance.netProfit),
    },
    revenueOverTime: (data.revenueOverTime || []).map((month) => ({
      label: month.label,
      revenue: num(month.revenue),
      leads: num(month.leads),
    })),
  };
}