import request, { ApiError, setToken, setSessionPolicy } from "../api";

function requireOk401(error) {
  if (error instanceof ApiError && error.statusCode === 401) {
    throw Object.assign(new Error("Session expired — please sign in again"), { statusCode: 401 });
  }
  throw error;
}

/* ------------------------------- Leads ------------------------------- */

export async function listLeads({ search = "", status = "all", page = 1, pageSize = 8, sortBy = "createdAt", sortDir = "desc" } = {}) {
  try {
    return await request("/leads", { params: { search, status, page, pageSize, sortBy, sortDir } });
  } catch (error) {
    requireOk401(error);
  }
}

export async function getLead(id) {
  try {
    return await request(`/leads/${id}`);
  } catch (error) {
    requireOk401(error);
  }
}

export async function createLead(input) {
  try {
    return await request("/leads", { method: "POST", body: input });
  } catch (error) {
    requireOk401(error);
  }
}

export async function updateLeadStatus(id, status, extra = {}) {
  try {
    return await request(`/leads/${id}/status`, {
      method: "PATCH",
      body: { status, ...extra },
    });
  } catch (error) {
    requireOk401(error);
  }
}

export async function addNoteToLead(id, message) {
  try {
    return await request(`/leads/${id}/notes`, { method: "POST", body: { message } });
  } catch (error) {
    requireOk401(error);
  }
}

export async function deleteLead(id) {
  try {
    return await request(`/leads/${id}`, { method: "DELETE" });
  } catch (error) {
    requireOk401(error);
  }
}

/* ------------------------------ Projects ------------------------------ */

export async function listProjects(params = {}) {
  try {
    return await request("/projects", { params });
  } catch (error) {
    requireOk401(error);
  }
}

export async function getProject(id) {
  try {
    return await request(`/projects/${id}`);
  } catch (error) {
    requireOk401(error);
  }
}

export async function createProject(payload) {
  try {
    return await request("/projects", { method: "POST", body: payload });
  } catch (error) {
    requireOk401(error);
  }
}

export async function updateProject(id, payload) {
  try {
    return await request(`/projects/${id}`, { method: "PATCH", body: payload });
  } catch (error) {
    requireOk401(error);
  }
}

export async function approveProject(id) {
  try {
    return await request(`/projects/${id}/approve`, { method: "POST" });
  } catch (error) {
    requireOk401(error);
  }
}

export async function rejectProject(id, reason, notes) {
  try {
    return await request(`/projects/${id}/reject`, { method: "POST", body: { reason, notes } });
  } catch (error) {
    requireOk401(error);
  }
}

export async function updateProjectStatus(id, projectStatus) {
  try {
    return await request(`/projects/${id}/status`, { method: "POST", body: { projectStatus } });
  } catch (error) {
    requireOk401(error);
  }
}

export async function deleteProject(id) {
  try {
    return await request(`/projects/${id}`, { method: "DELETE" });
  } catch (error) {
    requireOk401(error);
  }
}

/* ------------------------------ Payments ------------------------------ */

export async function listPayments(projectId) {
  try {
    return await request("/payments", { params: { projectId } });
  } catch (error) {
    requireOk401(error);
  }
}

export async function addPayment(payload) {
  try {
    return await request("/payments", { method: "POST", body: payload });
  } catch (error) {
    requireOk401(error);
  }
}

/* ------------------------------ Expenses ------------------------------ */

export async function listExpenses(projectId) {
  try {
    return await request("/expenses", { params: { projectId } });
  } catch (error) {
    requireOk401(error);
  }
}

export async function addExpense(payload) {
  try {
    return await request("/expenses", { method: "POST", body: payload });
  } catch (error) {
    requireOk401(error);
  }
}

/* ----------------------------- Follow-ups ----------------------------- */

export async function listFollowUps() {
  try {
    return await request("/follow-ups");
  } catch (error) {
    requireOk401(error);
  }
}

export async function completeFollowUp(followUpId) {
  try {
    return await request(`/follow-ups/${followUpId}/complete`, { method: "PATCH" });
  } catch (error) {
    requireOk401(error);
  }
}

export async function updateFollowUp(id, payload) {
  try {
    return await request(`/follow-ups/${id}`, { method: "PATCH", body: payload });
  } catch (error) {
    requireOk401(error);
  }
}

export async function scheduleFollowUp(payload) {
  try {
    return await request("/follow-ups", { method: "POST", body: payload });
  } catch (error) {
    requireOk401(error);
  }
}

export async function deleteFollowUp(id) {
  try {
    return await request(`/follow-ups/${id}`, { method: "DELETE" });
  } catch (error) {
    requireOk401(error);
  }
}

/* ------------------------------- Clients ------------------------------ */

export async function listClients() {
  try {
    return await request("/clients");
  } catch (error) {
    requireOk401(error);
  }
}

export async function getClientProfile(id) {
  try {
    return await request(`/clients/${id}`);
  } catch (error) {
    requireOk401(error);
  }
}

export async function updateClient(id, payload) {
  try {
    return await request(`/clients/${id}`, { method: "PATCH", body: payload });
  } catch (error) {
    requireOk401(error);
  }
}

/* --------------------------- Metrics & analytics ---------------------- */

export async function getDashboardMetrics() {
  try {
    return await request("/dashboard/metrics");
  } catch (error) {
    requireOk401(error);
  }
}

export async function getAnalytics({ periodDays = null } = {}) {
  try {
    return await request("/analytics", { params: { periodDays: periodDays ?? "" } });
  } catch (error) {
    requireOk401(error);
  }
}

/* -------------------------------- Auth -------------------------------- */

export async function getCaptcha() {
  return request("/auth/captcha");
}

export async function login(email, password, altcha) {
  const payload = await request("/auth/login", {
    method: "POST",
    body: { email, password, altcha },
  });
  setToken(payload.token);
  if (payload.session) setSessionPolicy(payload.session);
  return payload.user;
}

export async function forgotPassword(email) {
  return request("/auth/forgot-password", {
    method: "POST",
    body: { email },
  });
}

export async function resetPassword(email, resetToken, newPassword) {
  return request("/auth/reset-password", {
    method: "POST",
    body: { email, resetToken, newPassword },
  });
}

export async function changePassword(currentPassword, newPassword) {
  return request("/auth/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
}

export async function resetAllData() {
  try {
    return await request("/crm/reset", { method: "POST" });
  } catch (error) {
    requireOk401(error);
  }
}

/* --------------------------- CRM Assistant ---------------------------- */

export async function getAssistantInsights() {
  try {
    return await request("/assistant/insights");
  } catch (error) {
    requireOk401(error);
  }
}
