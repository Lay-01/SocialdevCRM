import * as mock from "./mock/api";
import * as remote from "./remote/api";
import { fetchHealth, isDemoMode } from "./api";

// Short TTL so we re-detect DB availability/config changes quickly, without
// firing a health request on every single API call (and without ever caching
// the mock fallback permanently).
const BACKEND_TTL_MS = 10_000;
let dataBackendCache = { value: null, at: 0 };
let authBackendCache = { value: null, at: 0 };

function resolveDataBackend() {
  if (isDemoMode()) return Promise.resolve(mock);
  const now = Date.now();
  if (dataBackendCache.value && now - dataBackendCache.at < BACKEND_TTL_MS) {
    return Promise.resolve(dataBackendCache.value);
  }
  return (async () => {
    // In live (non-demo) mode, ALWAYS use the remote API. Never fall back to
    // mock data — that would show dummy seed data in a real account.
    const backend = remote;
    dataBackendCache = { value: backend, at: Date.now() };
    return backend;
  })();
}

// Authentication remains live whenever the API is reachable. Database-backed
// CRM data can still fall back to the offline mock without turning password
// recovery into a fake, non-delivering flow.
function resolveAuthBackend() {
  if (isDemoMode()) return Promise.resolve(mock);
  const now = Date.now();
  if (authBackendCache.value && now - authBackendCache.at < BACKEND_TTL_MS) {
    return Promise.resolve(authBackendCache.value);
  }
  return (async () => {
    try {
      await fetchHealth();
      authBackendCache = { value: remote, at: Date.now() };
      return remote;
    } catch {
      authBackendCache = { value: mock, at: Date.now() };
      return mock;
    }
  })();
}

async function callBackend(method, ...args) {
  const backend = await resolveDataBackend();
  try {
    const result = await backend[method](...args);
    if (backend === mock && isDemoMode()) mock.persistDemo?.();
    return result;
  } catch (error) {
    // In live (non-demo) mode, never fall back to mock data. Surface the error
    // so the user sees a real failure instead of dummy seed data.
    if (backend === remote) {
      throw error;
    }
    if (
      backend === mock &&
      (error.statusCode === 502 || error.statusCode === 503 || error.statusCode === 0)
    ) {
      const result = await mock[method](...args);
      if (isDemoMode()) mock.persistDemo?.();
      return result;
    }
    throw error;
  }
}

/* ------------------------------- Leads ------------------------------- */

export async function listLeads(params) {
  return callBackend("listLeads", params);
}

export async function getLead(id) {
  return callBackend("getLead", id);
}

export async function createLead(input) {
  return callBackend("createLead", input);
}

export async function updateLeadStatus(id, status, extra) {
  return callBackend("updateLeadStatus", id, status, extra);
}

export async function addNoteToLead(id, message) {
  return callBackend("addNoteToLead", id, message);
}

export async function deleteLead(id) {
  return callBackend("deleteLead", id);
}

/* ------------------------------ Projects ------------------------------ */

export async function listProjects(params) {
  return callBackend("listProjects", params);
}

export async function getProject(id) {
  return callBackend("getProject", id);
}

export async function createProject(payload) {
  return callBackend("createProject", payload);
}

export async function updateProject(id, payload) {
  return callBackend("updateProject", id, payload);
}

export async function approveProject(id) {
  return callBackend("approveProject", id);
}

export async function rejectProject(id, reason, notes) {
  return callBackend("rejectProject", id, reason, notes);
}

export async function updateProjectStatus(id, projectStatus) {
  return callBackend("updateProjectStatus", id, projectStatus);
}

export async function deleteProject(id) {
  return callBackend("deleteProject", id);
}

/* ------------------------------ Payments ------------------------------ */

export async function listPayments(projectId) {
  return callBackend("listPayments", projectId);
}

export async function addPayment(payload) {
  return callBackend("addPayment", payload);
}

/* ------------------------------ Expenses ------------------------------ */

export async function listExpenses(projectId) {
  return callBackend("listExpenses", projectId);
}

export async function addExpense(payload) {
  return callBackend("addExpense", payload);
}

/* ----------------------------- Follow-ups ----------------------------- */

export async function listFollowUps() {
  return callBackend("listFollowUps");
}

export async function scheduleFollowUp(payload) {
  return callBackend("scheduleFollowUp", payload);
}

export async function completeFollowUp(followUpId) {
  return callBackend("completeFollowUp", followUpId);
}

export async function updateFollowUp(id, payload) {
  return callBackend("updateFollowUp", id, payload);
}

export async function deleteFollowUp(id) {
  return callBackend("deleteFollowUp", id);
}

/* ------------------------------- Clients ------------------------------ */

export async function listClients() {
  return callBackend("listClients");
}

export async function getClientProfile(id) {
  return callBackend("getClientProfile", id);
}

export async function updateClient(id, payload) {
  return callBackend("updateClient", id, payload);
}

/* --------------------------- Metrics & analytics ---------------------- */

export async function getDashboardMetrics() {
  return callBackend("getDashboardMetrics");
}

export async function getAnalytics(params) {
  return callBackend("getAnalytics", params);
}

/* -------------------------------- Auth -------------------------------- */

export async function getCaptcha() {
  return (await resolveAuthBackend()).getCaptcha();
}

export async function login(email, password, altcha) {
  return (await resolveAuthBackend()).login(email, password, altcha);
}

export async function forgotPassword(email) {
  return (await resolveAuthBackend()).forgotPassword(email);
}

export async function resetPassword(email, resetToken, newPassword) {
  return (await resolveAuthBackend()).resetPassword(email, resetToken, newPassword);
}

export async function changePassword(currentPassword, newPassword) {
  return (await resolveAuthBackend()).changePassword(currentPassword, newPassword);
}

export async function resetAllData() {
  return callBackend("resetAllData");
}

/* --------------------------- CRM Assistant ---------------------------- */

export async function getAssistantInsights() {
  return callBackend("getAssistantInsights");
}

/* --------------------------- Team & Users ----------------------------- */
/* Owner-only, live backend only (demo mode is rejected inside team.js). */

export {
  getMe,
  listUsers,
  createUser,
  updateUser,
  resetUserPassword,
  deleteUser,
} from "./team";
