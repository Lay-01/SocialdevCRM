/**
 * Persistent server-side sessions.
 *
 * Each login creates a session row (user_sessions table) keyed by an
 * unguessable `sid` carried in the JWT. Sessions expire after
 * `session.ttlMinutes` of inactivity and at an absolute lifetime of
 * `session.absoluteHours`. Only explicit keepalive calls (genuine client
 * activity) refresh `last_activity_at` — ordinary API requests never do.
 *
 * Enforcement is fail-closed: a token without a valid, unrevoked, unexpired
 * session is rejected. When Supabase is not configured (local single-owner
 * dev) sessions live in an in-memory map with identical semantics; when the
 * DB is configured but the table is unavailable (migration not yet applied)
 * creation falls back to memory so login keeps working, while checks for
 * sessions the server has never seen still fail closed.
 */

import crypto from "node:crypto";
import env from "../config/env.js";
import getSupabaseClient, { isDatabaseConfigured } from "../config/supabase.js";

const IDLE_MS = env.session.ttlMinutes * 60 * 1000;
const ABSOLUTE_MS = env.session.absoluteHours * 60 * 60 * 1000;

const memorySessions = new Map(); // sid -> { userId, workspaceId, createdAt, lastActivityAt, expiresAt, revokedAt }

export function sessionPolicy() {
  return {
    idleTtlMinutes: env.session.ttlMinutes,
    warningMinutes: env.session.warningMinutes,
    absoluteHours: env.session.absoluteHours,
  };
}

function memoryRecord(userId, workspaceId) {
  const now = Date.now();
  return {
    userId: String(userId),
    workspaceId: workspaceId ?? null,
    createdAt: now,
    lastActivityAt: now,
    expiresAt: now + ABSOLUTE_MS,
    revokedAt: null,
  };
}

function isExpiredRecord(rec, now = Date.now()) {
  if (!rec || rec.revokedAt) return true;
  if (now > rec.expiresAt) return true;
  return now - rec.lastActivityAt > IDLE_MS;
}

function normalizeRow(row) {
  if (!row) return null;
  return {
    userId: String(row.user_id),
    workspaceId: row.workspace_id ?? null,
    createdAt: new Date(row.created_at).getTime(),
    lastActivityAt: new Date(row.last_activity_at).getTime(),
    expiresAt: new Date(row.expires_at).getTime(),
    revokedAt: row.revoked_at ? new Date(row.revoked_at).getTime() : null,
  };
}

/** Create a session for a freshly authenticated user. Returns the sid. */
export async function createSession(userId, workspaceId = null) {
  const sid = crypto.randomUUID();
  if (isDatabaseConfigured()) {
    try {
      const client = getSupabaseClient();
      const { error } = await client.from("user_sessions").insert({
        sid,
        user_id: String(userId),
        workspace_id: workspaceId ?? null,
        expires_at: new Date(Date.now() + ABSOLUTE_MS).toISOString(),
      });
      if (error) throw error;
      return sid;
    } catch {
      // user_sessions migration may not be applied yet — fall back to memory.
      memorySessions.set(sid, memoryRecord(userId, workspaceId));
      return sid;
    }
  }
  memorySessions.set(sid, memoryRecord(userId, workspaceId));
  return sid;
}

async function loadSession(sid) {
  if (!sid) return null;
  const mem = memorySessions.get(sid);
  if (mem) return mem;
  if (!isDatabaseConfigured()) return null;
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("user_sessions")
      .select("sid, user_id, workspace_id, created_at, last_activity_at, expires_at, revoked_at")
      .eq("sid", sid)
      .maybeSingle();
    if (error) return null;
    return normalizeRow(data);
  } catch {
    return null;
  }
}

/** True when the session is missing, revoked, idle-expired, or past its absolute expiry. */
export async function checkSession(sid) {
  if (!sid) return true;
  const rec = await loadSession(sid);
  if (!rec) return true;
  if (isExpiredRecord(rec)) {
    memorySessions.delete(sid);
    return true;
  }
  return false;
}

/** Record genuine user activity (keepalive only). No-op for unknown sessions. */
export async function recordActivity(sid) {
  if (!sid) return;
  const mem = memorySessions.get(sid);
  if (mem) {
    mem.lastActivityAt = Date.now();
    return;
  }
  if (!isDatabaseConfigured()) return;
  try {
    const client = getSupabaseClient();
    await client
      .from("user_sessions")
      .update({ last_activity_at: new Date().toISOString() })
      .eq("sid", sid)
      .is("revoked_at", null);
  } catch {
    // Best effort: expiry is still enforced against the stored timestamp.
  }
}

/** Session details for keepalive / /team/me responses, or null if invalid. */
export async function getSessionInfo(sid) {
  if (!sid) return null;
  const rec = await loadSession(sid);
  if (!rec || isExpiredRecord(rec)) return null;
  const remainingMs = Math.max(0, IDLE_MS - (Date.now() - rec.lastActivityAt));
  return {
    sid,
    userId: rec.userId,
    workspaceId: rec.workspaceId,
    lastActivityAt: new Date(rec.lastActivityAt).toISOString(),
    absoluteExpiresAt: new Date(rec.expiresAt).toISOString(),
    remainingSeconds: Math.round(remainingMs / 1000),
    idleTtlMinutes: env.session.ttlMinutes,
    warningMinutes: env.session.warningMinutes,
    absoluteHours: env.session.absoluteHours,
  };
}

/** Legacy helper: remaining idle seconds for a session (0 when invalid). */
export async function getRemainingTime(sid) {
  const info = await getSessionInfo(sid);
  return info ? info.remainingSeconds : 0;
}

export async function revokeSession(sid) {
  if (!sid) return;
  const mem = memorySessions.get(sid);
  if (mem) mem.revokedAt = Date.now();
  if (!isDatabaseConfigured()) return;
  try {
    const client = getSupabaseClient();
    await client
      .from("user_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("sid", sid)
      .is("revoked_at", null);
  } catch {
    // ignore
  }
}

/** Revoke every session for a user (password reset/change, deactivation, delete). */
export async function revokeAllForUser(userId, { exceptSid = null } = {}) {
  if (!userId) return;
  const uid = String(userId);
  for (const [sid, rec] of memorySessions) {
    if (rec.userId === uid && sid !== exceptSid) rec.revokedAt = Date.now();
  }
  if (!isDatabaseConfigured()) return;
  try {
    const client = getSupabaseClient();
    let query = client
      .from("user_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("user_id", uid)
      .is("revoked_at", null);
    if (exceptSid) query = query.neq("sid", exceptSid);
    await query;
  } catch {
    // ignore — revocation is best-effort against an unavailable DB
  }
}

// Backwards-compatible aliases (older call sites used uid-keyed signatures).
export const checkSessionTimeout = checkSession;

export default {
  sessionPolicy,
  createSession,
  checkSession,
  checkSessionTimeout,
  recordActivity,
  getSessionInfo,
  getRemainingTime,
  revokeSession,
  revokeAllForUser,
};
