import { getClient, mapClient, mapLeadSimple, throwDatabaseError } from "./db-mapping.js";
import { mapProject } from "./projects.service.js";

/**
 * Dashboard + analytics metrics. All aggregation happens here on the server;
 * the UI only renders what it receives (never recomputes money).
 */

async function fetchAll() {
  const client = getClient();
  const [leadsResult, clientsResult, projectsResult, followUpsResult] = await Promise.all([
    client.from("leads").select("*"),
    client.from("clients").select("*"),
    client.from("projects").select("*, payments(*), expenses_list:expenses(*)"),
    client.from("follow_ups").select("*"),
  ]);
  if (leadsResult.error) throwDatabaseError(leadsResult.error, "fetchLeadsForMetrics");
  if (clientsResult.error) throwDatabaseError(clientsResult.error, "fetchClientsForMetrics");
  if (projectsResult.error) throwDatabaseError(projectsResult.error, "fetchProjectsForMetrics");
  if (followUpsResult.error) throwDatabaseError(followUpsResult.error, "fetchFollowUpsForMetrics");
  return {
    leads: leadsResult.data.map((row) => mapLeadSimple(row)),
    clients: clientsResult.data.map((row) => ({ ...mapClient(row), startDate: row.start_date })),
    projects: (projectsResult.data || []).map(mapProject),
    followUps: followUpsResult.data || [],
  };
}

export async function getDashboardMetrics() {
  const { leads, clients, projects, followUps } = await fetchAll();

  const countBy = (status) => leads.filter((lead) => lead.status === status).length;
  const wonLeads = leads.filter((lead) => lead.status === "won");
  const lostLeads = leads.filter((lead) => lead.status === "lost");
  const decided = wonLeads.length + lostLeads.length;

  const approvedProjects = projects.filter((project) => project.approvalStatus === "approved");
  const finance = approvedProjects.reduce(
    (summary, project) => ({
      totalValue: summary.totalValue + project.financials.finalAgreedPrice,
      revenue: summary.revenue + project.financials.totalPaid,
      expenses: summary.expenses + project.financials.totalExpenses,
      expectedProfit: summary.expectedProfit + project.financials.expectedProfit,
      realizedProfit: summary.realizedProfit + project.financials.realizedProfit,
    }),
    { totalValue: 0, revenue: 0, expenses: 0, expectedProfit: 0, realizedProfit: 0 }
  );
  finance.pending = Math.max(finance.totalValue - finance.revenue, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const followUpCounts = followUps.reduce(
    (counts, followUp) => {
      if (followUp.completed) {
        counts.completed += 1;
        return counts;
      }
      const due = new Date(followUp.at);
      due.setHours(0, 0, 0, 0);
      if (due < today) counts.overdue += 1;
      else if (due.getTime() === today.getTime()) counts.today += 1;
      else counts.upcoming += 1;
      return counts;
    },
    { today: 0, upcoming: 0, overdue: 0, completed: 0 }
  );

  // Leads created & revenue recognized per month over the last 6 months:
  const months = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - offset);
    months.push({
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: date.toLocaleDateString("en-GB", { month: "short" }),
      leads: 0,
      revenue: 0,
    });
  }
  leads.forEach((lead) => {
    const created = new Date(lead.createdAt);
    const bucket = months.find((month) => month.key === `${created.getFullYear()}-${created.getMonth()}`);
    if (bucket) bucket.leads += 1;
  });
  projects.forEach((project) => {
    project.payments.forEach((payment) => {
      const paidAt = new Date(payment.paymentDate);
      const bucket = months.find((month) => month.key === `${paidAt.getFullYear()}-${paidAt.getMonth()}`);
      if (bucket) bucket.revenue += payment.amount;
    });
  });

  const groupCount = (key) =>
    Object.entries(
      leads.reduce((groups, lead) => {
        groups[lead[key]] = (groups[lead[key]] ?? 0) + 1;
        return groups;
      }, {})
    ).map(([name, count]) => ({ name, count }));

  return {
    counts: {
      total: leads.length,
      new: countBy("new"),
      contacted: countBy("contacted"),
      followUp: countBy("follow_up"),
      negotiation: countBy("negotiation"),
      won: wonLeads.length,
      lost: lostLeads.length,
    },
    projectCounts: {
      pendingApproval: projects.filter((project) => project.approvalStatus === "pending_approval").length,
      approved: approvedProjects.length,
      active: projects.filter(
        (project) =>
          project.approvalStatus === "approved" &&
          ["not_started", "in_progress", "on_hold"].includes(project.projectStatus)
      ).length,
      completed: projects.filter((project) => project.projectStatus === "completed").length,
      rejected: projects.filter((project) => project.approvalStatus === "rejected").length,
      cancelled: projects.filter((project) => project.projectStatus === "cancelled").length,
    },
    paymentCounts: {
      unpaid: projects.filter((project) => project.paymentStatus === "unpaid").length,
      partiallyPaid: projects.filter((project) => project.paymentStatus === "partially_paid").length,
      fullyPaid: projects.filter((project) => project.paymentStatus === "fully_paid").length,
      overdue: projects.filter((project) => project.paymentStatus === "overdue").length,
    },
    followUpCounts,
    conversionRate: decided > 0 ? Math.round((wonLeads.length / decided) * 100) : 0,
    finance: {
      ...finance,
      // Kept for older consumers that still render a single profit value.
      profit: finance.realizedProfit,
    },
    charts: {
      months,
      bySource: groupCount("source"),
      byService: Object.entries(
        projects.reduce((groups, project) => {
          groups[project.service] = (groups[project.service] ?? 0) + 1;
          return groups;
        }, {})
      ).map(([name, count]) => ({ name, count })),
      wonVsLost: [
        { name: "Won", value: wonLeads.length },
        { name: "Lost", value: lostLeads.length },
      ],
    },
  };
}

/**
 * Zero out every metric section the user is not authorized to see.
 * Structure is preserved (zeros) so clients render safely; the raw
 * aggregates never leave the server for unauthorized modules.
 * Owner sees everything.
 */
export function filterDashboardMetrics(metrics, user) {
  if (!user || user.role === "owner") return metrics;
  const perms = user.permissions ?? {};
  const canRead = (mod) => Boolean(perms[mod]);
  const canFinance = canRead("finance") || canRead("payments");
  const zeroCounts = (obj) => Object.fromEntries(Object.keys(obj || {}).map((k) => [k, 0]));
  const zeroFinance = {
    totalValue: 0, revenue: 0, expenses: 0, expectedProfit: 0, realizedProfit: 0, pending: 0, profit: 0,
  };
  return {
    ...metrics,
    counts: canRead("leads") ? metrics.counts : zeroCounts(metrics.counts),
    projectCounts: canRead("projects") ? metrics.projectCounts : zeroCounts(metrics.projectCounts),
    paymentCounts: canFinance || canRead("projects") ? metrics.paymentCounts : zeroCounts(metrics.paymentCounts),
    followUpCounts: canRead("follow_ups") ? metrics.followUpCounts : zeroCounts(metrics.followUpCounts),
    conversionRate: canRead("leads") ? metrics.conversionRate : 0,
    finance: canFinance ? metrics.finance : zeroFinance,
    charts: {
      ...metrics.charts,
      months: (metrics.charts?.months || []).map((m) => ({
        ...m,
        leads: canRead("leads") ? m.leads : 0,
        revenue: canFinance ? m.revenue : 0,
      })),
      bySource: canRead("leads") ? metrics.charts?.bySource : [],
      byService: canRead("projects") ? metrics.charts?.byService : [],
      wonVsLost: canRead("leads") ? metrics.charts?.wonVsLost : [],
    },
  };
}

export async function getAnalytics({ periodDays }) {
  const { leads, projects } = await fetchAll();

  const cutoff = periodDays ? new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000) : null;
  const inPeriod = (date) => !cutoff || new Date(date) >= cutoff;

  const scopedLeads = leads.filter((lead) => inPeriod(lead.createdAt));
  const scopedProjects = projects.filter((project) => inPeriod(project.startDate || project.createdAt));

  const wonLeads = scopedLeads.filter((lead) => lead.status === "won");
  const lostLeads = scopedLeads.filter((lead) => lead.status === "lost");
  const decided = wonLeads.length + lostLeads.length;

  const totals = scopedProjects.reduce(
    (summary, project) => ({
      totalValue: summary.totalValue + project.financials.finalAgreedPrice,
      received: summary.received + project.financials.totalPaid,
      expenses: summary.expenses + project.financials.totalExpenses,
      expectedProfit: summary.expectedProfit + project.financials.expectedProfit,
      realizedProfit: summary.realizedProfit + project.financials.realizedProfit,
    }),
    { totalValue: 0, received: 0, expenses: 0, expectedProfit: 0, realizedProfit: 0 }
  );
  totals.pending = Math.max(totals.totalValue - totals.received, 0);
  const avgDealValue =
    scopedProjects.length > 0 ? Math.round(totals.totalValue / scopedProjects.length) : 0;

  function rollup(key, revenueMap) {
    const groups = {};
    scopedLeads.forEach((lead) => {
      groups[lead[key]] ??= { name: lead[key], leads: 0, won: 0, revenue: 0 };
      groups[lead[key]].leads += 1;
      if (lead.status === "won") groups[lead[key]].won += 1;
    });
    if (revenueMap) {
      Object.entries(revenueMap).forEach(([name, revenue]) => {
        groups[name] ??= { name, leads: 0, won: 0, revenue: 0 };
        groups[name].revenue += revenue;
      });
    }
    return Object.values(groups);
  }

  const revenueByService = {};
  scopedProjects.forEach((project) => {
    const service = project.service ?? "other";
    revenueByService[service] = (revenueByService[service] ?? 0) + project.financials.totalPaid;
  });

  return {
    periodDays: periodDays ?? null,
    leadMetrics: {
      total: scopedLeads.length,
      won: wonLeads.length,
      lost: lostLeads.length,
      conversionRate: decided > 0 ? Math.round((wonLeads.length / decided) * 100) : 0,
      responseRate:
        scopedLeads.length > 0
          ? Math.round(
              (scopedLeads.filter((lead) => lead.status !== "new").length /
                scopedLeads.length) *
                100
            )
          : 0,
      avgDealValue,
    },
    financialMetrics: {
      totalValue: totals.totalValue,
      revenue: totals.received,
      expenses: totals.expenses,
      netProfit: totals.realizedProfit,
      pending: totals.pending,
      avgDealValue,
    },
    byService: rollup("service", revenueByService),
    bySource: rollup("source", null),
  };
}

export default { getDashboardMetrics, getAnalytics, filterDashboardMetrics };
