/**
 * Thin fetch wrapper for the Express API.
 * - Attaches the stored Bearer token to every request
 * - Normalizes errors into ApiError (message + statusCode + field map)
 * - 401 clears the session so the route guard redirects to /login
 *
 * Storage is mode-aware: live credentials live under tsd_crm_* keys and demo
 * credentials under tsd_demo_* keys. Password/demo slots never mix, and
 * clearing one mode never touches the other.
 */

import { sanitizePermissions } from "@/lib/permission-core";

const TOKEN_KEY = "tsd_crm_token";
const USER_KEY = "tsd_crm_user";
const DEMO_TOKEN_KEY = "tsd_demo_token";
const DEMO_USER_KEY = "tsd_demo_user";
const SESSION_POLICY_KEY = "tsd_session_policy";
export const DEMO_KEY = "tsd_demo_mode";

export class ApiError extends Error {
  constructor(message, statusCode = 0, fields = null) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.fields = fields;
  }
}

function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage failures
  }
}

function storageRemove(...keys) {
  try {
    keys.forEach((key) => localStorage.removeItem(key));
  } catch {
    // ignore storage failures
  }
}

/**
 * Validate a persisted user object. A locally tampered record must never
 * grant privileges: `isOwner` is dropped (role is server-issued only),
 * unknown roles fall back to employee, and permissions are sanitized.
 */
export function sanitizeStoredUser(raw, { demo = false } = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const user = {
    id: raw.id ?? raw.uid ?? undefined,
    email: typeof raw.email === "string" ? raw.email : "",
    name: typeof raw.name === "string" ? raw.name : "",
    role: demo && raw.role === "owner" ? "owner" : raw.role === "owner" && !demo ? "owner" : "employee",
    permissions: sanitizePermissions(raw.permissions),
  };
  const workspaceId = raw.workspaceId ?? raw.workspace_id ?? undefined;
  if (workspaceId) user.workspaceId = workspaceId;
  if (demo) user.isOwner = user.role === "owner";
  return user;
}

export function isDemoMode() {
  return storageGet(DEMO_KEY) === "true";
}

export function getToken() {
  return isDemoMode() ? storageGet(DEMO_TOKEN_KEY) : storageGet(TOKEN_KEY);
}

export function setToken(token) {
  storageSet(isDemoMode() ? DEMO_TOKEN_KEY : TOKEN_KEY, token);
}

/** Clear only the credentials of the current mode (live or demo). */
export function clearToken() {
  if (isDemoMode()) {
    storageRemove(DEMO_TOKEN_KEY, DEMO_USER_KEY, DEMO_KEY);
  } else {
    storageRemove(TOKEN_KEY, USER_KEY, SESSION_POLICY_KEY);
  }
}

export function clearLiveSession() {
  storageRemove(TOKEN_KEY, USER_KEY, SESSION_POLICY_KEY);
}

export function getStoredUser() {
  const demo = isDemoMode();
  try {
    const raw = storageGet(demo ? DEMO_USER_KEY : USER_KEY);
    return raw ? sanitizeStoredUser(JSON.parse(raw), { demo }) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  const demo = isDemoMode();
  if (!user) {
    storageRemove(demo ? DEMO_USER_KEY : USER_KEY);
    return;
  }
  storageSet(demo ? DEMO_USER_KEY : USER_KEY, JSON.stringify(sanitizeStoredUser(user, { demo })));
}

export function getUserEmail() {
  return getStoredUser()?.email || "";
}

/* ------------------------- Server session policy ------------------------ */

export function getSessionPolicy() {
  try {
    const raw = JSON.parse(storageGet(SESSION_POLICY_KEY) || "null");
    const idleTtlMinutes = Number(raw?.idleTtlMinutes);
    const warningMinutes = Number(raw?.warningMinutes);
    return {
      idleTtlMinutes: Number.isFinite(idleTtlMinutes) && idleTtlMinutes > 0 ? idleTtlMinutes : 40,
      warningMinutes: Number.isFinite(warningMinutes) && warningMinutes >= 0 ? warningMinutes : 2,
      absoluteExpiresAt: typeof raw?.absoluteExpiresAt === "string" ? raw.absoluteExpiresAt : null,
    };
  } catch {
    return { idleTtlMinutes: 40, warningMinutes: 2, absoluteExpiresAt: null };
  }
}

export function setSessionPolicy(policy) {
  if (!policy || typeof policy !== "object") return;
  const current = getSessionPolicy();
  const idleTtlMinutes = Number(policy.idleTtlMinutes ?? policy.ttlMinutes);
  const warningMinutes = Number(policy.warningMinutes);
  storageSet(
    SESSION_POLICY_KEY,
    JSON.stringify({
      idleTtlMinutes: Number.isFinite(idleTtlMinutes) && idleTtlMinutes > 0 ? idleTtlMinutes : current.idleTtlMinutes,
      warningMinutes: Number.isFinite(warningMinutes) && warningMinutes >= 0 ? warningMinutes : current.warningMinutes,
      absoluteExpiresAt: policy.absoluteExpiresAt ?? current.absoluteExpiresAt,
    })
  );
}

/* ------------------------------ Demo mode ------------------------------- */
/* Demo mode serves the local mock backend and persists its data to this
   browser only (localStorage). Nothing is written to the database. */

export function enterDemo() {
  storageSet(DEMO_KEY, "true");
  storageSet(DEMO_TOKEN_KEY, "demo_session");
  storageSet(
    DEMO_USER_KEY,
    JSON.stringify({ email: "the.social.dev12@gmail.com", role: "owner", isOwner: true })
  );
}

export function exitDemo() {
  storageRemove("tsd_demo_state", DEMO_TOKEN_KEY, DEMO_USER_KEY, DEMO_KEY);
}

/** Revoke the server session (best effort) then clear the live session. */
export async function logout() {
  if (!isDemoMode()) {
    try {
      await request("/auth/logout", { method: "POST" });
    } catch {
      // Best effort: a revoked-session network failure must not block sign-out.
    }
  }
  clearToken();
}

async function request(path, { method = "GET", body, params } = {}) {
  // Hard guard: demo mode must never touch the live API / real data.
  if (isDemoMode()) {
    throw new ApiError("Live data is not available in demo mode", 403);
  }

  const url = new URL(`/api${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, value);
      }
    });
  }

  const headers = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Cannot reach the server. Check your connection.", 0);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON response body — leave payload null.
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearToken();
      // Notify any listening component that the session expired
      try {
        window.dispatchEvent(new Event("tsd_session_expired"));
      } catch {
        // ignore
      }
    }

    const error = payload?.error ?? {};
    throw new ApiError(
      error.message ?? `Request failed (${response.status})`,
      response.status,
      error.fields ?? null
    );
  }

  return payload;
}

/** GET /api/health — used to decide between live API and mock fallback. */
export function fetchHealth() {
  return request("/health");
}

export default request;
