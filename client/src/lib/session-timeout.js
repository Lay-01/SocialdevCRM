/**
 * Client-side session timeout management.
 *
 * Idle limits come from the server session policy (login / /team/me
 * responses, persisted by services/api); defaults are 40 min idle / 2 min
 * warning. Only genuine user activity (pointer/keyboard/scroll/touch —
 * deliberately throttled, not every mousemove burst) resets the local
 * timers and is reported to POST /api/auth/keepalive. Background API
 * requests never count as activity.
 *
 * Cross-tab sync uses BroadcastChannel with a localStorage fallback.
 * destroySessionTimeout() only tears down this tab's timers/listeners —
 * it never broadcasts expiry and never clears the stored session.
 *
 * Expiry is authoritative on the server: a 401 from keepalive/validation
 * (or a server SESSION_EXPIRED response) expires the session; transient
 * network/5xx failures are ignored so a flaky connection cannot log the
 * user out. Demo mode never starts a timeout.
 */

import { clearToken, getToken, getSessionPolicy, isDemoMode } from "@/services/api";

const KEEPALIVE_CHECK_MS = 30_000;
const ACTIVITY_THROTTLE_MS = 5_000;
const ACTIVITY_EVENTS = ["mousedown", "keydown", "scroll", "click", "touchstart"];

let policy = getSessionPolicy();
const idleMs = () => Math.max(1, policy.idleTtlMinutes) * 60 * 1000;
const warningMs = () => Math.max(0, policy.warningMinutes) * 60 * 1000;

let timerId = null;
let warningId = null;
let keepaliveId = null;
let bc = null;
let storageHandler = null;
let focusHandler = null;
let visibilityHandler = null;
let started = false;
let expired = false;
let warningShown = false;
let dirtyActivity = false;
let lastBroadcastAt = 0;

const listeners = new Set();
const warningListeners = new Set();

function scheduleWarning() {
  clearTimeout(warningId);
  const delay = idleMs() - warningMs();
  if (delay <= 0) return;
  warningId = setTimeout(() => {
    if (expired || warningShown || !started) return;
    warningShown = true;
    warningListeners.forEach((fn) => fn(warningMs() / 1000));
  }, delay);
}

function scheduleExpiry() {
  clearTimeout(timerId);
  timerId = setTimeout(() => expire(), idleMs());
}

function resetTimers() {
  warningShown = false;
  scheduleWarning();
  scheduleExpiry();
}

function broadcast(message) {
  try {
    bc?.postMessage(message);
    return;
  } catch {
    // fall through to the storage-event fallback
  }
  try {
    localStorage.setItem("tsd_crm_session_sync", JSON.stringify({ ...message, at: Date.now() }));
  } catch {
    // ignore
  }
}

function expire() {
  if (expired) return;
  expired = true;
  clearTimeout(timerId);
  clearTimeout(warningId);
  clearInterval(keepaliveId);
  keepaliveId = null;
  clearToken();
  listeners.forEach((fn) => fn());
  broadcast({ type: "EXPIRE" });
}

async function pingKeepalive() {
  if (!getToken() || expired || !started) return;
  try {
    const res = await fetch("/api/auth/keepalive", {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${getToken()}`,
      },
    });
    if (res.status === 401) {
      expire();
      return;
    }
    if (!res.ok) return;
    const payload = await res.json().catch(() => null);
    if (payload && typeof payload === "object") {
      policy = {
        idleTtlMinutes: Number(payload.idleTtlMinutes) || policy.idleTtlMinutes,
        warningMinutes: Number(payload.warningMinutes ?? policy.warningMinutes),
        absoluteExpiresAt: payload.absoluteExpiresAt || policy.absoluteExpiresAt,
      };
    }
  } catch {
    // Transient network failure: stay signed in; next check retries.
  }
}

function onActivity() {
  if (expired || !started) return;
  dirtyActivity = true;
  resetTimers();
  const now = Date.now();
  if (now - lastBroadcastAt >= ACTIVITY_THROTTLE_MS) {
    lastBroadcastAt = now;
    broadcast({ type: "ACTIVITY" });
  }
}

function teardownListeners() {
  clearTimeout(timerId);
  clearTimeout(warningId);
  clearInterval(keepaliveId);
  timerId = null;
  warningId = null;
  keepaliveId = null;
  ACTIVITY_EVENTS.forEach((event) => {
    window.removeEventListener(event, onActivity);
  });
  if (focusHandler) window.removeEventListener("focus", focusHandler);
  if (visibilityHandler) window.removeEventListener("visibilitychange", visibilityHandler);
  if (storageHandler) window.removeEventListener("storage", storageHandler);
  focusHandler = null;
  visibilityHandler = null;
  storageHandler = null;
  try {
    bc?.close();
  } catch {
    // ignore
  }
  bc = null;
}

function start() {
  if (typeof window === "undefined" || started) return;
  if (!getToken() || isDemoMode()) return;
  policy = getSessionPolicy();
  started = true;
  expired = false;
  warningShown = false;
  dirtyActivity = false;

  ACTIVITY_EVENTS.forEach((event) => {
    window.addEventListener(event, onActivity, { passive: true });
  });

  try {
    bc = new BroadcastChannel("tsd_crm_session");
    bc.onmessage = (event) => {
      const data = event.data || {};
      if (data.type === "EXPIRE") {
        expire();
      } else if (data.type === "ACTIVITY" && !expired) {
        resetTimers();
      }
    };
  } catch {
    bc = null;
  }

  storageHandler = (event) => {
    if (event.key !== "tsd_crm_session_sync" || !event.newValue) return;
    try {
      const data = JSON.parse(event.newValue);
      if (data.type === "EXPIRE") expire();
      else if (data.type === "ACTIVITY" && !expired) resetTimers();
    } catch {
      // ignore malformed sync payloads
    }
  };
  window.addEventListener("storage", storageHandler);

  resetTimers();

  keepaliveId = setInterval(() => {
    if (dirtyActivity) {
      dirtyActivity = false;
      void pingKeepalive();
    }
  }, KEEPALIVE_CHECK_MS);

  focusHandler = () => {
    if (!getToken() || expired) return;
    void pingKeepalive();
  };
  window.addEventListener("focus", focusHandler);

  visibilityHandler = () => {
    if (!document.hidden) focusHandler?.();
  };
  window.addEventListener("visibilitychange", visibilityHandler);
}

/**
 * Start (idempotently) tracking inactivity. Safe to call again after
 * destroySessionTimeout() — e.g. after re-login — expiry state resets.
 */
export function initSessionTimeout(onExpire, onWarning) {
  if (typeof onExpire === "function") listeners.add(onExpire);
  if (typeof onWarning === "function") warningListeners.add(onWarning);
  start();
  return { stop: destroySessionTimeout };
}

/** Tear down timers/listeners in THIS tab only. Never expires other tabs. */
export function destroySessionTimeout() {
  teardownListeners();
  started = false;
  expired = false;
  warningShown = false;
  dirtyActivity = false;
}

/** Record genuine user activity (e.g. "Stay Signed In" click) immediately. */
export function recordActivity() {
  if (!started) return;
  dirtyActivity = false;
  resetTimers();
  broadcast({ type: "ACTIVITY" });
  void pingKeepalive();
}

export function isSessionExpired() {
  return expired;
}

export default {
  initSessionTimeout,
  destroySessionTimeout,
  recordActivity,
  isSessionExpired,
};
