import {
  listLeads,
  listProjects,
  listFollowUps,
  listClients,
  getAnalytics,
} from "@/services";
import { LEAD_STATUSES, LEAD_SOURCES, SERVICES, findOption } from "./constants";
import { formatCurrency, formatDate } from "./utils";

/**
 * Report engine — builds per-section datasets (Leads, Projects, Follow-ups,
 * Clients, Lost Leads, Finance, Analytics) plus combined groups (Pipeline,
 * Business, Complete) from the live data layer, and exports them as CSV
 * (sheet) or PDF. No dummy data: every row comes from the same services the
 * UI uses.
 */

const label = (options, value) => findOption(options, value)?.label ?? value ?? "";
const money = (value) => formatCurrency(Number(value || 0));
const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];
const APPROVALS = [
  { value: "pending_approval", label: "Pending Approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];
const EXECUTION = [
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];
const PAYMENTS = [
  { value: "unpaid", label: "Unpaid" },
  { value: "partially_paid", label: "Partially Paid" },
  { value: "fully_paid", label: "Fully Paid" },
  { value: "overdue", label: "Overdue" },
];

async function fetchAllLeads() {
  const pageSize = 100;
  const all = [];
  let page = 1;
  for (let i = 0; i < 50; i += 1) {
    const result = await listLeads({ page, pageSize, status: "all" });
    const items = result?.items ?? [];
    all.push(...items);
    const total = result?.total ?? all.length;
    if (items.length < pageSize || all.length >= total) break;
    page += 1;
  }
  return all;
}

/* ------------------------------ Builders ------------------------------ */

function leadsSection(leads) {
  return {
    heading: "Leads",
    columns: ["Business", "Contact", "Phone", "Email", "Service", "Source", "Budget", "Status", "Priority", "Added"],
    rows: leads.map((l) => [
      l.businessName || "—",
      l.contactPerson || "—",
      l.phone || "—",
      l.email || "—",
      label(SERVICES, l.service),
      label(LEAD_SOURCES, l.source),
      money(l.budget),
      label(LEAD_STATUSES, l.status),
      label(PRIORITIES, l.priority),
      l.createdAt ? formatDate(l.createdAt) : "—",
    ]),
  };
}

function lostLeadsSection(leads) {
  const lost = leads.filter((l) => l.status === "lost");
  return {
    heading: "Lost Leads",
    columns: ["Business", "Contact", "Phone", "Email", "Service", "Budget", "Lost Reason", "Lost Notes"],
    rows: lost.map((l) => [
      l.businessName || "—",
      l.contactPerson || "—",
      l.phone || "—",
      l.email || "—",
      label(SERVICES, l.service),
      money(l.budget),
      label(
        [
          { value: "too_expensive", label: "Too Expensive" },
          { value: "budget_issue", label: "Budget Issue" },
          { value: "not_interested", label: "Not Interested" },
          { value: "went_with_another_agency", label: "Went With Another Agency" },
          { value: "project_cancelled", label: "Project Cancelled" },
          { value: "no_response", label: "No Response" },
          { value: "timing_issue", label: "Timing Issue" },
          { value: "other", label: "Other" },
        ],
        l.lostReason
      ),
      l.lostNotes || "—",
    ]),
  };
}

function projectsSection(projects) {
  return {
    heading: "Projects",
    columns: ["Project", "Client", "Service", "Approval", "Execution", "Agreed Price", "Received", "Payment"],
    rows: (projects || []).map((p) => [
      p.projectName || "Untitled",
      p.businessName || "—",
      label(SERVICES, p.service),
      label(APPROVALS, p.approvalStatus),
      label(EXECUTION, p.projectStatus),
      money(p.financials?.finalAgreedPrice),
      money(p.financials?.totalPaid),
      label(PAYMENTS, p.paymentStatus),
    ]),
  };
}

function followUpsSection(followUps) {
  const rows = (followUps || []).map((f) => {
    const related = f.lead?.businessName || f.client?.businessName || f.project?.projectName || "—";
    return [
      related,
      f.at ? formatDate(f.at) : "—",
      f.time || "—",
      label(
        [
          { value: "call", label: "Call" },
          { value: "whatsapp", label: "WhatsApp" },
          { value: "email", label: "Email" },
          { value: "instagram", label: "Instagram" },
          { value: "linkedin", label: "LinkedIn" },
          { value: "meeting", label: "Meeting" },
          { value: "other", label: "Other" },
        ],
        f.method
      ),
      f.completed ? "Completed" : label(
        [
          { value: "overdue", label: "Overdue" },
          { value: "due_today", label: "Due Today" },
          { value: "upcoming", label: "Upcoming" },
          { value: "cancelled", label: "Cancelled" },
        ],
        f.status
      ),
      f.notes || "—",
    ];
  });
  return { heading: "Follow-ups", columns: ["Related To", "Date", "Time", "Method", "Status", "Notes"], rows };
}

function clientsSection(clients) {
  return {
    heading: "Clients",
    columns: ["Business", "Contact", "Phone", "Email", "Projects", "Project Value", "Received", "Pending", "Realized Profit"],
    rows: (clients || []).map((c) => [
      c.businessName || "—",
      c.contactPerson || "—",
      c.phone || "—",
      c.email || "—",
      String((c.projects || []).length || c.projectCount || 0),
      money(c.totalProjectValue),
      money(c.totalAmountPaid),
      money(c.totalPending),
      money(c.realizedProfit),
    ]),
  };
}

function financeSection(projects) {
  const approved = (projects || []).filter((p) => p.approvalStatus === "approved");
  const rows = approved.map((p) => {
    const fin = p.financials || {};
    return [
      p.projectName || "Untitled",
      p.businessName || "—",
      money(fin.finalAgreedPrice),
      money(fin.totalPaid),
      money(fin.pendingAmount),
      money(fin.totalExpenses),
      money(fin.expectedProfit),
      money(fin.realizedProfit),
      label(PAYMENTS, p.paymentStatus),
    ];
  });

  const totals = approved.reduce(
    (acc, p) => {
      const fin = p.financials || {};
      return {
        value: acc.value + (fin.finalAgreedPrice || 0),
        paid: acc.paid + (fin.totalPaid || 0),
        pending: acc.pending + (fin.pendingAmount || 0),
        expenses: acc.expenses + (fin.totalExpenses || 0),
        expected: acc.expected + (fin.expectedProfit || 0),
        realized: acc.realized + (fin.realizedProfit || 0),
      };
    },
    { value: 0, paid: 0, pending: 0, expenses: 0, expected: 0, realized: 0 }
  );

  rows.push([
    "TOTAL",
    `${approved.length} approved projects`,
    money(totals.value),
    money(totals.paid),
    money(totals.pending),
    money(totals.expenses),
    money(totals.expected),
    money(totals.realized),
    "",
  ]);

  return {
    heading: "Finance — Approved Project Financials",
    columns: ["Project", "Client", "Agreed Price", "Received", "Pending", "Expenses", "Expected Profit", "Realized Profit", "Payment Status"],
    rows,
  };
}

function analyticsSections(data) {
  const lm = data.leadMetrics || {};
  const fm = data.financialMetrics || {};
  const summary = {
    heading: "Analytics — Summary",
    columns: ["Metric", "Value"],
    rows: [
      ["Total Leads", String(lm.total ?? 0)],
      ["Won", String(lm.won ?? 0)],
      ["Lost", String(lm.lost ?? 0)],
      ["Conversion Rate", `${lm.conversionRate ?? 0}%`],
      ["Response Rate", `${lm.responseRate ?? 0}%`],
      ["Revenue", money(fm.revenue)],
      ["Pending", money(fm.pending)],
      ["Expenses", money(fm.expenses)],
      ["Net Profit", money(fm.netProfit)],
      ["Average Deal Size", money(fm.avgDealValue)],
    ],
  };
  const byService = {
    heading: "Analytics — Performance by Service",
    columns: ["Service", "Leads", "Won", "Revenue"],
    rows: (data.byService || []).map((r) => [label(SERVICES, r.name), String(r.leads ?? 0), String(r.won ?? 0), money(r.revenue)]),
  };
  const bySource = {
    heading: "Analytics — Performance by Source",
    columns: ["Source", "Leads", "Won", "Revenue"],
    rows: (data.bySource || []).map((r) => [label(LEAD_SOURCES, r.name), String(r.leads ?? 0), String(r.won ?? 0), money(r.revenue)]),
  };
  return [summary, byService, bySource];
}

/* --------------------------- Group assemblers -------------------------- */

function pipelineSections(leads, projects, followUps, clients) {
  const counts = {};
  for (const lead of leads) counts[lead.status] = (counts[lead.status] || 0) + 1;
  const funnel = {
    heading: "Pipeline — Lead Funnel",
    columns: ["Stage", "Count"],
    rows: [["Total Leads", String(leads.length)], ...LEAD_STATUSES.map((s) => [s.label, String(counts[s.value] || 0)])],
  };
  return [funnel, leadsSection(leads), projectsSection(projects), followUpsSection(followUps), clientsSection(clients), lostLeadsSection(leads)];
}

/* ------------------------------ Public API ----------------------------- */

const TITLES = {
  leads: "Leads Report",
  projects: "Projects Report",
  followups: "Follow-ups Report",
  clients: "Clients Report",
  "lost-leads": "Lost Leads Report",
  finance: "Finance Report",
  analytics: "Analytics Report",
  pipeline: "Pipeline Report (combined)",
  business: "Business Report (combined)",
  complete: "Complete Report (all sections)",
};

export async function buildReport(section = "complete") {
  const generatedAt = new Date().toLocaleString();
  const title = `The Social Dev CRM — ${TITLES[section] ?? "Report"}`;
  const sections = [];

  if (section === "leads") {
    sections.push(leadsSection(await fetchAllLeads()));
  } else if (section === "projects") {
    sections.push(projectsSection((await listProjects()) || []));
  } else if (section === "followups") {
    const result = await listFollowUps();
    sections.push(followUpsSection(result?.all || []));
  } else if (section === "clients") {
    sections.push(clientsSection((await listClients()) || []));
  } else if (section === "lost-leads") {
    sections.push(lostLeadsSection(await fetchAllLeads()));
  } else if (section === "finance") {
    sections.push(financeSection((await listProjects()) || []));
  } else if (section === "analytics") {
    sections.push(...analyticsSections((await getAnalytics({})) || {}));
  } else if (section === "pipeline") {
    const [leads, projects, followUps, clients] = await Promise.all([
      fetchAllLeads(),
      listProjects(),
      listFollowUps(),
      listClients(),
    ]);
    sections.push(...pipelineSections(leads, projects || [], followUps?.all || [], clients || []));
  } else if (section === "business") {
    const [projects, analytics] = await Promise.all([listProjects(), getAnalytics({})]);
    sections.push(financeSection(projects || []));
    sections.push(...analyticsSections(analytics || {}));
  } else {
    // complete
    const [leads, projects, followUps, clients, analytics] = await Promise.all([
      fetchAllLeads(),
      listProjects(),
      listFollowUps(),
      listClients(),
      getAnalytics({}),
    ]);
    sections.push(...pipelineSections(leads, projects || [], followUps?.all || [], clients || []));
    sections.push(financeSection(projects || []));
    sections.push(...analyticsSections(analytics || {}));
  }

  return { title, generatedAt, sections };
}

function escapeCsv(value) {
  const str = String(value ?? "");
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function toCsv(report) {
  const lines = [escapeCsv(report.title), escapeCsv(`Generated: ${report.generatedAt}`), ""];
  for (const section of report.sections) {
    lines.push(escapeCsv(section.heading));
    lines.push(section.columns.map(escapeCsv).join(","));
    for (const row of section.rows) lines.push(row.map(escapeCsv).join(","));
    lines.push("");
  }
  return lines.join("\n");
}

function triggerDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

async function exportPdf(report, filename) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFillColor(11, 13, 15);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 22, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(report.title, 12, 14);
  doc.setTextColor(120, 126, 135);
  doc.setFontSize(9);
  doc.text(`Generated: ${report.generatedAt}`, 12, 19);

  let firstSection = true;
  for (const section of report.sections) {
    if (!firstSection) doc.addPage();
    firstSection = false;
    doc.setTextColor(20, 22, 25);
    doc.setFontSize(11);
    doc.text(section.heading, 12, 32);
    autoTable(doc, {
      startY: 36,
      head: [section.columns],
      body: section.rows,
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [26, 29, 33], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [245, 246, 248] },
    });
  }

  doc.save(filename);
}

export async function downloadReport({ section = "complete", format = "csv" } = {}) {
  const report = await buildReport(section);
  const date = new Date().toISOString().slice(0, 10);
  const base = `tsd-${section}-${date}`;
  if (format === "pdf") {
    await exportPdf(report, `${base}.pdf`);
  } else {
    triggerDownload(`${base}.csv`, toCsv(report), "text/csv;charset=utf-8;");
  }
  return report;
}