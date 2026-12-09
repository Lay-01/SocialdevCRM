import metricsService from "../services/metrics.service.js";

/**
 * CRM Assistant controller — READ-ONLY.
 * Reuses the existing metrics service (no duplicated business logic) and
 * returns only aggregate statistics (never full database records).
 */

const TIMEOUT_MS = 8_000;

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(
      () => reject(Object.assign(new Error(message), { statusCode: 504, code: "TIMEOUT" })),
      ms
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

async function getInsights(request, response, next) {
  try {
    const rawMetrics = await withTimeout(
      metricsService.getDashboardMetrics(),
      TIMEOUT_MS,
      "Insights request timed out"
    );
    const metrics = metricsService.filterDashboardMetrics(rawMetrics, request.user);

    const counts = metrics.counts || {};
    const projectCounts = metrics.projectCounts || {};
    const finance = metrics.finance || {};

    response.json({
      generatedAt: new Date().toISOString(),
      leads: {
        total: num(counts.total),
        new: num(counts.new),
        contacted: num(counts.contacted),
        followUp: num(counts.followUp),
        negotiation: num(counts.negotiation),
        won: num(counts.won),
        lost: num(counts.lost),
      },
      projects: {
        pendingApproval: num(projectCounts.pendingApproval),
        approved: num(projectCounts.approved),
        active: num(projectCounts.active),
        completed: num(projectCounts.completed),
        rejected: num(projectCounts.rejected),
        cancelled: num(projectCounts.cancelled),
      },
      finance: {
        totalValue: num(finance.totalValue),
        revenue: num(finance.revenue),
        pending: num(finance.pending),
        expenses: num(finance.expenses),
        expectedProfit: num(finance.expectedProfit),
        netProfit: num(finance.realizedProfit),
      },
      conversionRate: num(metrics.conversionRate),
      revenueOverTime: (metrics.charts?.months || []).map((month) => ({
        label: month.label,
        revenue: num(month.revenue),
        leads: num(month.leads),
      })),
    });
  } catch (error) {
    // Log detail server-side only; never expose DB/internal details to clients.
    console.error("[assistant] getInsights failed:", error?.message || error);
    next(
      Object.assign(new Error("Insights are temporarily unavailable"), {
        statusCode: 502,
        code: "ASSISTANT_UNAVAILABLE",
      })
    );
  }
}

export default { getInsights };