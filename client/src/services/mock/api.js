import { seedLeads, seedClients, seedFollowUps } from "./seed";
import { LEAD_STATUSES } from "@/lib/constants";
import { setToken, isDemoMode } from "../api";

const DEMO_STORE_KEY = "tsd_demo_state";

// Reduced latency for better perceived performance (50ms instead of 150ms)
const latency = () => new Promise((resolve) => setTimeout(resolve, 50));
let idSeq = 2000;
const nextId = (prefix) => `${prefix}_${idSeq++}`;

function getLocalDateStr(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// In-memory data store initialized from seed
let leads = structuredClone(seedLeads);
let clients = [];
let projects = [];
let payments = [];
let expenses = [];
let followUps = [];
let activities = [];

// Memoization cache for project financials
let projectFinancialsCache = new Map();
let paymentsCache = new Map();
let expensesCache = new Map();

function invalidateProjectCache(projectId) {
  if (projectId) {
    projectFinancialsCache.delete(projectId);
  } else {
    projectFinancialsCache.clear();
  }
  paymentsCache.clear();
  expensesCache.clear();
}

function getProjectPayments(projectId) {
  if (!paymentsCache.has(projectId)) {
    paymentsCache.set(projectId, payments.filter((p) => p.projectId === projectId));
  }
  return paymentsCache.get(projectId);
}

function getProjectExpenses(projectId) {
  if (!expensesCache.has(projectId)) {
    expensesCache.set(projectId, expenses.filter((e) => e.projectId === projectId));
  }
  return expensesCache.get(projectId);
}

// Initialize projects, payments, and clients from legacy seed dataset
function initStore() {
  // Convert seed clients to real Clients & Projects models
  seedClients.forEach((sc, idx) => {
    const origLead = leads.find((l) => l.id === sc.leadId);
    const clientId = `client_${idx + 1}`;
    const projectId = `proj_${idx + 1}`;

    clients.push({
      id: clientId,
      leadId: sc.leadId,
      businessName: origLead?.businessName || `Client ${idx + 1}`,
      contactPerson: origLead?.contactPerson || "Contact Person",
      phone: origLead?.phone || "",
      email: origLead?.email || "",
      website: origLead?.website || "",
      location: origLead?.location || "",
      notes: "",
      createdAt: sc.startDate,
    });

    const finalAgreed = sc.value || 50000;
    const rec = sc.received || 0;
    const exp = sc.expenses || 0;

    projects.push({
      id: projectId,
      projectName: sc.projectName,
      leadId: sc.leadId,
      clientId,
      businessName: origLead?.businessName || "Client Business",
      service: origLead?.service || "other",
      description: "Project description and scope.",
      requirements: "Complete requirements specification: UI design, responsive frontend, API integration, and user acceptance testing.",
      estimatedBudget: finalAgreed,
      proposedPrice: finalAgreed,
      discount: 0,
      additionalCharges: 0,
      finalAgreedPrice: finalAgreed,
      startDate: sc.startDate,
      deadline: sc.deadline,
      actualStartDate: sc.startDate,
      actualCompletionDate: sc.projectStatus === "completed" ? sc.deadline : null,
      approvalStatus: "approved",
      projectStatus: sc.projectStatus || "in_progress",
      paymentStatus: rec >= finalAgreed ? "fully_paid" : rec > 0 ? "partially_paid" : "unpaid",
      rejectionReason: null,
      expenses: exp,
      notes: "Project notes",
      createdAt: sc.startDate,
    });

    if (rec > 0) {
      payments.push({
        id: `pay_${idx + 1}`,
        projectId,
        clientId,
        amount: rec,
        paymentDate: sc.startDate,
        paymentMethod: "upi",
        referenceId: `REF_${1000 + idx}`,
        notes: "Initial payment",
        createdAt: sc.startDate,
      });
    }

    if (exp > 0) {
      expenses.push({
        id: `exp_${idx + 1}`,
        projectId,
        clientId,
        category: "software",
        description: "Third party services",
        amount: exp,
        expenseDate: sc.startDate,
        paymentMethod: "card",
        notes: "Software tools",
        createdAt: sc.startDate,
      });
    }
  });

  // Convert seed follow-ups
  followUps = seedFollowUps.map((sf, idx) => ({
    id: sf.id || `fu_${idx + 1}`,
    leadId: sf.leadId || null,
    clientId: sf.clientId || null,
    projectId: sf.projectId || null,
    at: sf.at,
    time: "11:00 AM",
    method: sf.method || "call",
    notes: sf.notes || "",
    completed: sf.completed || false,
    completedAt: sf.completed ? sf.at : null,
    status: sf.completed ? "completed" : "upcoming",
    createdAt: sf.at,
  }));
}

initStore();

/* ------------------------- Demo persistence ----------------------------- */
/* In demo mode the mock store is mirrored to localStorage so the visitor's
   changes survive refreshes in their own browser only. Never touches the DB. */

function hydrateDemo() {
  try {
    if (!isDemoMode()) return;
    const raw = localStorage.getItem(DEMO_STORE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved.leads)) leads = saved.leads;
    if (Array.isArray(saved.clients)) clients = saved.clients;
    if (Array.isArray(saved.projects)) projects = saved.projects;
    if (Array.isArray(saved.payments)) payments = saved.payments;
    if (Array.isArray(saved.expenses)) expenses = saved.expenses;
    if (Array.isArray(saved.followUps)) followUps = saved.followUps;
    if (Array.isArray(saved.activities)) activities = saved.activities;
    invalidateProjectCache();
  } catch {
    // ignore corrupt demo state
  }
}

export function persistDemo() {
  try {
    if (!isDemoMode()) return;
    localStorage.setItem(
      DEMO_STORE_KEY,
      JSON.stringify({ leads, clients, projects, payments, expenses, followUps, activities })
    );
  } catch {
    // ignore quota / storage failures
  }
}

export function clearDemoStore() {
  try {
    localStorage.removeItem(DEMO_STORE_KEY);
  } catch {
    // ignore
  }
}

hydrateDemo();

function logActivity(leadId, clientId, projectId, message) {
  const act = { id: nextId("act"), leadId, clientId, projectId, message, at: new Date().toISOString() };
  activities = [act, ...activities];
  if (leadId) {
    leads = leads.map((l) => (l.id === leadId ? { ...l, activities: [...(l.activities || []), act] } : l));
  }
}

function computeProjectFinancials(proj) {
  // Check cache first
  if (projectFinancialsCache.has(proj.id)) {
    return projectFinancialsCache.get(proj.id);
  }
  
  const projPayments = getProjectPayments(proj.id);
  const projExpenses = getProjectExpenses(proj.id);

  const totalPaid = projPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalExpenses = projExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const price = Number(proj.finalAgreedPrice || 0);

  const pendingAmount = Math.max(price - totalPaid, 0);
  const expectedProfit = price - totalExpenses;
  const realizedProfit = totalPaid - totalExpenses;

  let paymentStatus = "unpaid";
  if (totalPaid >= price && price > 0) {
    paymentStatus = "fully_paid";
  } else if (totalPaid > 0) {
    paymentStatus = "partially_paid";
  }
  if (proj.deadline && new Date(proj.deadline) < new Date() && totalPaid < price) {
    paymentStatus = "overdue";
  }

  const result = {
    ...proj,
    finalAgreedPrice: price,
    totalPaid,
    pendingAmount,
    totalExpenses,
    expectedProfit,
    realizedProfit,
    paymentStatus,
    financials: {
      finalAgreedPrice: price,
      totalPaid,
      pendingAmount,
      totalExpenses,
      expectedProfit,
      realizedProfit,
      paymentStatus,
    },
    payments: projPayments,
    expensesList: projExpenses,
    activities: activities.filter((activity) => activity.projectId === proj.id),
  };
  
  // Cache the result
  projectFinancialsCache.set(proj.id, result);
  return result;
}

/* ----------------------------- Projects ----------------------------- */

export async function listProjects(params = {}) {
  await latency();
  let items = projects.map(computeProjectFinancials);

  if (params.section) {
    switch (params.section) {
      case "pending_approval":
        items = items.filter((p) => p.approvalStatus === "pending_approval");
        break;
      case "approved":
        items = items.filter((p) => p.approvalStatus === "approved");
        break;
      case "active":
        items = items.filter(
          (p) =>
            p.approvalStatus === "approved" &&
            ["not_started", "in_progress", "on_hold"].includes(p.projectStatus)
        );
        break;
      case "completed":
        items = items.filter((p) => p.projectStatus === "completed");
        break;
      case "rejected":
        items = items.filter((p) => p.approvalStatus === "rejected");
        break;
      case "cancelled":
        items = items.filter((p) => p.projectStatus === "cancelled");
        break;
      default:
        break;
    }
  }

  if (params.clientId) {
    items = items.filter((p) => p.clientId === params.clientId);
  }

  if (params.leadId) {
    items = items.filter((p) => p.leadId === params.leadId);
  }

  return items;
}

export async function getProject(id) {
  await latency();
  const raw = projects.find((p) => p.id === id);
  if (!raw) throw Object.assign(new Error("Project not found"), { statusCode: 404 });
  return computeProjectFinancials(raw);
}

export async function createProject(payload) {
  await latency();
  const proposed = Number(payload.proposedPrice || 0);
  const discount = Number(payload.discount || 0);
  const additional = Number(payload.additionalCharges || 0);
  const finalAgreed =
    payload.finalAgreedPrice !== undefined
      ? Number(payload.finalAgreedPrice)
      : Math.max(proposed - discount + additional, 0);

  const newProj = {
    id: nextId("proj"),
    projectName: payload.projectName || "New Project",
    leadId: payload.leadId || null,
    clientId: payload.clientId || null,
    businessName: payload.businessName || "Client Business",
    service: payload.service || "other",
    description: payload.description || "",
    requirements: payload.requirements || "",
    estimatedBudget: Number(payload.estimatedBudget || 0),
    proposedPrice: proposed,
    discount,
    additionalCharges: additional,
    finalAgreedPrice: finalAgreed,
    startDate: payload.startDate || new Date().toISOString(),
    deadline: payload.deadline || null,
    actualStartDate: null,
    actualCompletionDate: null,
    approvalStatus: payload.approvalStatus || "pending_approval",
    projectStatus: payload.projectStatus || "not_started",
    paymentStatus: "unpaid",
    rejectionReason: null,
    expenses: 0,
    notes: payload.notes || "",
    createdAt: new Date().toISOString(),
  };

  projects = [newProj, ...projects];
  invalidateProjectCache(); // Invalidate all cache since we added a new project
  logActivity(payload.leadId, payload.clientId, newProj.id, `Project "${newProj.projectName}" created`);
  return computeProjectFinancials(newProj);
}

export async function updateProject(id, payload) {
  await latency();
  const idx = projects.findIndex((p) => p.id === id);
  if (idx === -1) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  projects[idx] = { ...projects[idx], ...payload };
  invalidateProjectCache(id); // Invalidate cache for this project
  return computeProjectFinancials(projects[idx]);
}

export async function approveProject(id) {
  await latency();
  const proj = projects.find((p) => p.id === id);
  if (!proj) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  proj.approvalStatus = "approved";
  proj.actualStartDate ??= new Date().toISOString();

  // Create or link client if not present
  if (!proj.clientId && proj.leadId) {
    let clientObj = clients.find((c) => c.leadId === proj.leadId);
    if (!clientObj) {
      const origLead = leads.find((l) => l.id === proj.leadId);
      clientObj = {
        id: nextId("client"),
        leadId: proj.leadId,
        businessName: origLead?.businessName || proj.businessName,
        contactPerson: origLead?.contactPerson || "Contact Person",
        phone: origLead?.phone || "",
        email: origLead?.email || "",
        website: origLead?.website || "",
        location: origLead?.location || "",
        notes: "",
        createdAt: new Date().toISOString(),
      };
      clients = [clientObj, ...clients];
    }
    proj.clientId = clientObj.id;
    
    // Update lead status to won
    const origLead = leads.find((l) => l.id === proj.leadId);
    if (origLead) origLead.status = "won";
  }

  logActivity(proj.leadId, proj.clientId, id, `Project "${proj.projectName}" approved 🎉`);
  invalidateProjectCache(id); // Invalidate cache for this project
  return computeProjectFinancials(proj);
}

export async function rejectProject(id, reason, notes) {
  await latency();
  const proj = projects.find((p) => p.id === id);
  if (!proj) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  proj.approvalStatus = "rejected";
  proj.rejectionReason = reason || "Other";
  if (notes) proj.notes = `${proj.notes ? `${proj.notes}\n` : ""}${notes}`;

  logActivity(proj.leadId, proj.clientId, id, `Project "${proj.projectName}" rejected (${reason || "No reason"})`);
  invalidateProjectCache(id); // Invalidate cache for this project
  return computeProjectFinancials(proj);
}

export async function updateProjectStatus(id, projectStatus) {
  await latency();
  const proj = projects.find((p) => p.id === id);
  if (!proj) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  proj.projectStatus = projectStatus;
  if (projectStatus === "in_progress" && !proj.actualStartDate) {
    proj.actualStartDate = new Date().toISOString();
  }
  if (projectStatus === "completed") {
    proj.actualCompletionDate = new Date().toISOString();
  }

  logActivity(proj.leadId, proj.clientId, id, `Project status updated to ${projectStatus}`);
  invalidateProjectCache(id); // Invalidate cache for this project
  return computeProjectFinancials(proj);
}

export async function deleteProject(id) {
  await latency();
  projects = projects.filter((p) => p.id !== id);
  invalidateProjectCache();
  return { success: true, id };
}

/* ----------------------------- Payments ----------------------------- */

export async function listPayments(projectId) {
  await latency();
  if (projectId) {
    return payments.filter((p) => p.projectId === projectId);
  }
  return payments;
}

export async function addPayment({ projectId, amount, paymentDate, paymentMethod, referenceId, notes }) {
  await latency();
  const proj = projects.find((p) => p.id === projectId);
  if (!proj) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  const numAmount = Number(amount);
  if (Number.isNaN(numAmount) || numAmount <= 0) {
    throw Object.assign(new Error("Payment amount must be greater than 0"), { statusCode: 422 });
  }

  const newPay = {
    id: nextId("pay"),
    projectId,
    clientId: proj.clientId || null,
    amount: numAmount,
    paymentDate: paymentDate || new Date().toISOString(),
    paymentMethod: paymentMethod || "upi",
    referenceId: referenceId || "",
    notes: notes || "",
    createdAt: new Date().toISOString(),
  };

  payments = [newPay, ...payments];
  invalidateProjectCache(projectId); // Invalidate cache

  logActivity(proj.leadId, proj.clientId, projectId, `Payment of ₹${numAmount.toLocaleString()} received via ${paymentMethod || "UPI"}`);
  return computeProjectFinancials(proj);
}

/* ----------------------------- Expenses ----------------------------- */

export async function listExpenses(projectId) {
  await latency();
  if (projectId) {
    return expenses.filter((e) => e.projectId === projectId);
  }
  return expenses;
}

export async function addExpense({ projectId, category, description, amount, expenseDate, paymentMethod, notes }) {
  await latency();
  const proj = projects.find((p) => p.id === projectId);
  if (!proj) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  const numAmount = Number(amount);
  if (Number.isNaN(numAmount) || numAmount <= 0) {
    throw Object.assign(new Error("Expense amount must be greater than 0"), { statusCode: 422 });
  }

  const newExp = {
    id: nextId("exp"),
    projectId,
    clientId: proj.clientId || null,
    category: category || "general",
    description: description || "",
    amount: numAmount,
    expenseDate: expenseDate || new Date().toISOString(),
    paymentMethod: paymentMethod || "",
    notes: notes || "",
    createdAt: new Date().toISOString(),
  };

  expenses = [newExp, ...expenses];
  invalidateProjectCache(projectId); // Invalidate cache
  logActivity(proj.leadId, proj.clientId, projectId, `Expense of ₹${numAmount.toLocaleString()} recorded (${description || category})`);
  return computeProjectFinancials(proj);
}

/* ---------------------------- Follow-ups ---------------------------- */

export async function listFollowUps() {
  await latency();
  const todayStr = getLocalDateStr(new Date());

  const items = followUps.map((fu) => {
    const lead = leads.find((l) => l.id === fu.leadId) ?? null;
    const client = clients.find((c) => c.id === fu.clientId) ?? null;
    const project = projects.find((p) => p.id === fu.projectId) ?? null;

    const itemDateStr = getLocalDateStr(fu.at);
    let computedStatus = "upcoming";
    if (fu.completed) {
      computedStatus = "completed";
    } else if (fu.status === "cancelled") {
      computedStatus = "cancelled";
    } else if (itemDateStr < todayStr) {
      computedStatus = "overdue";
    } else if (itemDateStr === todayStr) {
      computedStatus = "due_today";
    }

    return {
      ...fu,
      status: computedStatus,
      lead,
      client,
      project,
    };
  });

  return {
    overdue: items.filter((i) => i.status === "overdue"),
    today: items.filter((i) => i.status === "due_today"),
    upcoming: items.filter((i) => i.status === "upcoming"),
    completed: items.filter((i) => i.status === "completed"),
    cancelled: items.filter((i) => i.status === "cancelled"),
    all: items,
  };
}

export async function scheduleFollowUp({ leadId, clientId, projectId, at, time, method, notes }) {
  await latency();
  if (!at || !method) {
    throw Object.assign(new Error("Date and method are required"), { statusCode: 422 });
  }

  const newFu = {
    id: nextId("fu"),
    leadId: leadId || null,
    clientId: clientId || null,
    projectId: projectId || null,
    at,
    time: time || "",
    method: method || "call",
    notes: notes?.trim() ?? "",
    completed: false,
    completedAt: null,
    status: "upcoming",
    createdAt: new Date().toISOString(),
  };

  followUps = [newFu, ...followUps];
  logActivity(leadId, clientId, projectId, `Follow-up scheduled for ${new Date(at).toLocaleDateString()}`);
  return newFu;
}

export async function completeFollowUp(followUpId) {
  await latency();
  const fu = followUps.find((item) => item.id === followUpId);
  if (!fu) throw Object.assign(new Error("Follow-up not found"), { statusCode: 404 });

  fu.completed = true;
  fu.completedAt = new Date().toISOString();
  fu.status = "completed";
  logActivity(fu.leadId, fu.clientId, fu.projectId, `Follow-up completed (${fu.notes})`);
  return fu;
}

export async function updateFollowUp(id, payload) {
  await latency();
  const idx = followUps.findIndex((f) => f.id === id);
  if (idx === -1) throw Object.assign(new Error("Follow-up not found"), { statusCode: 404 });

  followUps[idx] = { ...followUps[idx], ...payload };
  return followUps[idx];
}

export async function deleteFollowUp(id) {
  await latency();
  followUps = followUps.filter((f) => f.id !== id);
  return { success: true };
}

/* ------------------------------ Clients ------------------------------ */

export async function listClients() {
  await latency();
  return clients.map((c) => {
    const clientProjects = projects
      .filter((p) => p.clientId === c.id)
      .map(computeProjectFinancials);

    const approvedProjects = clientProjects.filter((p) => p.approvalStatus === "approved");
    const totalProjectValue = approvedProjects.reduce((sum, p) => sum + p.finalAgreedPrice, 0);
    const totalAmountPaid = approvedProjects.reduce((sum, p) => sum + p.totalPaid, 0);
    const totalPending = Math.max(totalProjectValue - totalAmountPaid, 0);
    const totalExpenses = approvedProjects.reduce((sum, p) => sum + p.totalExpenses, 0);
    const expectedProfit = totalProjectValue - totalExpenses;
    const realizedProfit = totalAmountPaid - totalExpenses;

    const lead = leads.find((l) => l.id === c.leadId) ?? null;

    return {
      ...c,
      lead,
      projects: clientProjects,
      totalProjectValue,
      totalAmountPaid,
      totalPending,
      totalExpenses,
      expectedProfit,
      realizedProfit,
      financials: {
        totalProjectValue,
        totalAmountPaid,
        totalPending,
        totalExpenses,
        expectedProfit,
        realizedProfit,
      },
    };
  });
}

export async function getClientProfile(id) {
  await latency();
  const clientList = await listClients();
  const client = clientList.find((c) => c.id === id);
  if (!client) throw Object.assign(new Error("Client not found"), { statusCode: 404 });
  return client;
}

export async function updateClient(id, patch) {
  await latency();
  const idx = clients.findIndex((c) => c.id === id);
  if (idx === -1) throw Object.assign(new Error("Client not found"), { statusCode: 404 });

  clients[idx] = { ...clients[idx], ...patch };
  return getClientProfile(id);
}

/* --------------------------- Dashboard & Analytics --------------------------- */

export async function getAssistantInsights() {
  const m = await getDashboardMetrics();
  const c = m.counts || {};
  const pc = m.projectCounts || {};
  const fin = m.finance || {};
  const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    generatedAt: new Date().toISOString(),
    leads: {
      total: n(c.total),
      new: n(c.new),
      contacted: n(c.contacted),
      followUp: n(c.followUp),
      negotiation: n(c.negotiation),
      won: n(c.won),
      lost: n(c.lost),
    },
    projects: {
      pendingApproval: n(pc.pendingApproval),
      approved: n(pc.approved),
      active: n(pc.active),
      completed: n(pc.completed),
      rejected: n(pc.rejected),
      cancelled: n(pc.cancelled),
    },
    finance: {
      totalValue: n(fin.totalValue),
      revenue: n(fin.revenue),
      pending: n(fin.pending),
      expenses: n(fin.expenses),
      expectedProfit: n(fin.expectedProfit),
      netProfit: n(fin.realizedProfit),
    },
    conversionRate: n(m.conversionRate),
    revenueOverTime: (m.charts?.months || []).map((x) => ({
      label: x.label,
      revenue: n(x.revenue),
      leads: n(x.leads),
    })),
  };
}

export async function getDashboardMetrics() {
  await latency();
  const countByLeadStatus = (status) => leads.filter((l) => l.status === status).length;
  const countByProjectApproval = (status) => projects.filter((p) => p.approvalStatus === status).length;
  const countByProjectStatus = (status) => projects.filter((p) => p.projectStatus === status).length;
  const countByPaymentStatus = (status) => projects.filter((p) => computeProjectFinancials(p).paymentStatus === status).length;

  const computedProjects = projects.map(computeProjectFinancials);
  const approvedProjects = computedProjects.filter((p) => p.approvalStatus === "approved");

  const totalValue = approvedProjects.reduce((sum, p) => sum + p.finalAgreedPrice, 0);
  const revenue = approvedProjects.reduce((sum, p) => sum + p.totalPaid, 0);
  const totalExpenses = approvedProjects.reduce((sum, p) => sum + p.totalExpenses, 0);
  const pending = Math.max(totalValue - revenue, 0);
  const expectedProfit = totalValue - totalExpenses;
  const realizedProfit = revenue - totalExpenses;

  const wonLeads = leads.filter((l) => l.status === "won").length;
  const lostLeads = leads.filter((l) => l.status === "lost").length;
  const decided = wonLeads + lostLeads;

  const followUpGroups = await listFollowUps();

  return {
    counts: {
      total: leads.length,
      new: countByLeadStatus("new"),
      contacted: countByLeadStatus("contacted"),
      followUp: countByLeadStatus("follow_up"),
      negotiation: countByLeadStatus("negotiation"),
      won: wonLeads,
      lost: lostLeads,
    },
    projectCounts: {
      pendingApproval: countByProjectApproval("pending_approval"),
      approved: countByProjectApproval("approved"),
      active: projects.filter(
        (p) => p.approvalStatus === "approved" && ["not_started", "in_progress", "on_hold"].includes(p.projectStatus)
      ).length,
      completed: countByProjectStatus("completed"),
      rejected: countByProjectApproval("rejected"),
      cancelled: countByProjectStatus("cancelled"),
    },
    paymentCounts: {
      unpaid: countByPaymentStatus("unpaid"),
      partiallyPaid: countByPaymentStatus("partially_paid"),
      fullyPaid: countByPaymentStatus("fully_paid"),
      overdue: countByPaymentStatus("overdue"),
    },
    followUpCounts: {
      today: followUpGroups.today.length,
      upcoming: followUpGroups.upcoming.length,
      overdue: followUpGroups.overdue.length,
      completed: followUpGroups.completed.length,
    },
    conversionRate: decided > 0 ? Math.round((wonLeads / decided) * 100) : 0,
    finance: {
      totalValue,
      revenue,
      expenses: totalExpenses,
      expectedProfit,
      realizedProfit,
      pending,
    },
    charts: {
      bySource: Object.entries(
        leads.reduce((acc, l) => {
          acc[l.source] = (acc[l.source] || 0) + 1;
          return acc;
        }, {})
      ).map(([name, count]) => ({ name, count })),
      byService: Object.entries(
        projects.reduce((acc, p) => {
          acc[p.service] = (acc[p.service] || 0) + 1;
          return acc;
        }, {})
      ).map(([name, count]) => ({ name, count })),
      wonVsLost: [
        { name: "Won", value: wonLeads },
        { name: "Lost", value: lostLeads },
      ],
    },
  };
}

export async function getAnalytics({ periodDays = null } = {}) {
  await latency();
  const metrics = await getDashboardMetrics();

  return {
    periodDays,
    leadMetrics: {
      total: metrics.counts.total,
      won: metrics.counts.won,
      lost: metrics.counts.lost,
      conversionRate: metrics.conversionRate,
      responseRate: 85,
      avgDealValue: metrics.counts.won > 0 ? Math.round(metrics.finance.totalValue / metrics.counts.won) : 0,
    },
    financialMetrics: metrics.finance,
    byService: metrics.charts.byService,
    bySource: metrics.charts.bySource,
  };
}

/* ------------------------------- Leads ------------------------------- */

export async function listLeads({ search = "", status = "all", page = 1, pageSize = 8, sortBy = "createdAt", sortDir = "desc" } = {}) {
  await latency();
  const term = search.trim().toLowerCase();
  let rows = leads.filter((lead) => {
    if (status !== "all" && lead.status !== status) return false;
    if (!term) return true;
    return [lead.businessName, lead.contactPerson, lead.email, lead.location]
      .some((field) => field?.toLowerCase().includes(term));
  });

  const dir = sortDir === "asc" ? 1 : -1;
  rows = [...rows].sort((a, b) => {
    if (sortBy === "budget") return (a.budget - b.budget) * dir;
    return String(a[sortBy]).localeCompare(String(b[sortBy])) * dir;
  });

  const total = rows.length;
  const start = (page - 1) * pageSize;
  return { items: rows.slice(start, start + pageSize), total, page, pageSize };
}

export async function getLead(id) {
  await latency();
  const lead = leads.find((candidate) => candidate.id === id);
  if (!lead) throw Object.assign(new Error("Lead not found"), { statusCode: 404 });
  return lead;
}

export async function createLead(input) {
  await latency();
  const lead = {
    ...input,
    budget: Number(input.budget || 0),
    id: nextId("lead"),
    status: "new",
    lostReason: null,
    lostNotes: null,
    createdAt: new Date().toISOString(),
    activities: [
      { id: nextId("act"), leadId: null, message: "Lead created", at: new Date().toISOString() },
    ],
  };
  lead.activities[0].leadId = lead.id;
  leads = [lead, ...leads];
  return lead;
}

export async function updateLeadStatus(id, status, extra = {}) {
  await latency();
  const lead = leads.find((candidate) => candidate.id === id);
  if (!lead) throw Object.assign(new Error("Lead not found"), { statusCode: 404 });

  lead.status = status;

  if (status === "lost") {
    if (!extra.lostReason) throw Object.assign(new Error("Lost reason is required"), { statusCode: 422 });
    lead.lostReason = extra.lostReason;
    lead.lostNotes = extra.lostNotes ?? null;
  }

  if (status === "follow_up") {
    followUps = [
      {
        id: nextId("fu"),
        leadId: id,
        clientId: null,
        projectId: null,
        at: new Date().toISOString(),
        time: "",
        method: "call",
        notes: "Auto-created — lead marked for follow-up",
        completed: false,
        completedAt: null,
        status: "upcoming",
        createdAt: new Date().toISOString(),
      },
      ...followUps,
    ];
    logActivity(id, null, null, "Follow-up added to the follow-up pipeline");
  }

  if (status === "won") {
    // Check if client exists
    let clientObj = clients.find((c) => c.leadId === id);
    if (!clientObj) {
      clientObj = {
        id: nextId("client"),
        leadId: id,
        businessName: lead.businessName,
        contactPerson: lead.contactPerson,
        phone: lead.phone,
        email: lead.email,
        website: lead.website,
        location: lead.location,
        notes: "",
        createdAt: new Date().toISOString(),
      };
      clients = [clientObj, ...clients];
    }
  }

  return lead;
}

export async function deleteLead(id) {
  await latency();
  leads = leads.filter((item) => item.id !== id);
  return { success: true };
}

export async function addNoteToLead(id, noteText) {
  await latency();
  logActivity(id, null, null, noteText.trim());
  return getLead(id);
}

/* -------------------------------- Auth -------------------------------- */

let mockAuthPassword = "Lay@0201200402012004";
let mockResetToken = "123456";

export async function resetAllData() {
  await latency();
  leads = [];
  clients = [];
  projects = [];
  payments = [];
  expenses = [];
  followUps = [];
  activities = [];
  invalidateProjectCache();
  persistDemo();
  return { success: true, message: "All CRM records reset to 0." };
}

export async function getCaptcha() {
  await latency();
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let answer = "";
  for (let i = 0; i < 5; i++) {
    answer += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="48" viewBox="0 0 160 48" class="rounded-lg border border-slate-200 bg-slate-50 select-none">
    <rect width="100%" height="100%" fill="#f3f3f3" rx="8"/>
    <path d="M8 35 C42 6 84 44 152 14" fill="none" stroke="#a3a3a3" stroke-width="1.5" opacity="0.75"/>
    <text x="25" y="32" font-family="monospace" font-weight="bold" font-size="24" letter-spacing="2" fill="#171717">${answer}</text>
  </svg>`;

  return { captchaId: `mock_cap_${Date.now()}`, captchaSvg: svg };
}

export async function login(email, password) {
  await latency();
  if (
    String(email).trim().toLowerCase() !== "the.social.dev12@gmail.com" ||
    String(password).trim() !== String(mockAuthPassword).trim()
  ) {
    throw Object.assign(new Error("Invalid email or password"), {
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
    });
  }

  setToken(`mock_session_${Date.now()}`);
  return { email: "the.social.dev12@gmail.com" };
}

export async function forgotPassword(_email) {
  await latency();
  return {
    success: true,
    message: "If an account exists for this email, a 6-digit verification code has been sent.",
  };
}

export async function resetPassword(_email, resetToken, newPassword) {
  await latency();
  if (resetToken !== mockResetToken) {
    throw Object.assign(new Error("Invalid or expired password reset token"), { statusCode: 400 });
  }
  if (!newPassword || newPassword.length < 8) {
    throw Object.assign(new Error("Password must be at least 8 characters long"), { statusCode: 422 });
  }
  mockAuthPassword = newPassword;
  return { success: true, message: "Password updated successfully. You may now sign in with your new password." };
}

export async function changePassword(currentPassword, newPassword) {
  await latency();
  if (currentPassword !== mockAuthPassword) {
    throw Object.assign(new Error("Current password is incorrect"), { statusCode: 401 });
  }
  if (!newPassword || newPassword.length < 8) {
    throw Object.assign(new Error("Password must be at least 8 characters long"), { statusCode: 422 });
  }
  mockAuthPassword = newPassword;
  return { success: true, message: "Password changed successfully." };
}
