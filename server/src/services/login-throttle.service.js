/**
 * Progressive login throttling with persistent account/IP counters.
 *
 * Tracks failed attempts per account (email) and per IP address.
 * Dual tracking prevents both targeted account lockouts and IP-based
 * brute-force attacks while minimizing deliberate account lockouts.
 *
 * Progression:
 *   Stage 0 (level 0): 1-4 failures, no lockout
 *   Stage 1 (level 1): 5th failure -> 1 minute lockout
 *   Stage 2 (level 2): 5+3=8th failure -> 20 minute lockout
 *   Stage 3 (level 3): 8+2=10th failure -> 30 minute lockout
 *   After stage 3 lockout expires, retain level 3 until 60 min clean,
 *   then reset to stage 0.
 *   A successful permitted login resets the counter entirely.
 */

import getSupabaseClient, { isDatabaseConfigured } from "../config/supabase.js";

const LOCKOUT_LEVELS = [
  { threshold: 5,  lockoutMinutes: 1  }, // level 1
  { threshold: 8,  lockoutMinutes: 20 }, // level 2
  { threshold: 10, lockoutMinutes: 30 }, // level 3
];
const RESET_COOLDOWN_MS = 60 * 60 * 1000; // 60 min clean to reset from level 3

function nowMs() {
  return Date.now();
}

/** Compute the next lockout level and duration given current state + new failure. */
function nextLevel(currentCount, currentLevel) {
  const nextCount = currentCount + 1;

  // Already at max level: stay at max, apply stage-3 lockout duration
  if (currentLevel >= 3) {
    return { level: 3, count: nextCount, lockoutMinutes: 30 };
  }

  for (const stage of LOCKOUT_LEVELS) {
    if (nextCount >= stage.threshold) {
      return {
        level: LOCKOUT_LEVELS.indexOf(stage) + 1,
        count: nextCount,
        lockoutMinutes: stage.lockoutMinutes,
      };
    }
  }

  return { level: 0, count: nextCount, lockoutMinutes: 0 };
}

function minutesToMs(minutes) {
  return minutes * 60 * 1000;
}

/** Translate a raw DB row into a normalized throttle state. */
function normalizeRow(row) {
  if (!row) {
    return {
      identifier: "",
      kind: "",
      failedCount: 0,
      lockoutUntil: null,
      lockoutLevel: 0,
      lastAttempt: null,
    };
  }
  return {
    identifier: row.identifier,
    kind: row.kind,
    failedCount: row.failed_count ?? 0,
    lockoutUntil: row.lockout_until ? new Date(row.lockout_until).getTime() : null,
    lockoutLevel: row.lockout_level ?? 0,
    lastAttempt: row.last_attempt ? new Date(row.last_attempt).getTime() : null,
  };
}

/** Check whether an identifier is currently locked out. */
export async function checkThrottle(identifier, kind) {
  if (!isDatabaseConfigured()) {
    return { locked: false, remainingSeconds: 0, level: 0, failedCount: 0 };
  }

  const client = getSupabaseClient();
  const { data, error } = await client
    .from("login_attempts")
    .select("*")
    .eq("identifier", identifier)
    .eq("kind", kind)
    .maybeSingle();
  if (error) {
    // Fail open (matching the throttle middleware): a missing/unreachable
    // login_attempts table must not block legitimate sign-in with a 500.
    console.warn("[login-throttle] checkThrottle DB error, allowing:", error.message);
    return { locked: false, remainingSeconds: 0, level: 0, failedCount: 0 };
  }

  const state = normalizeRow(data);
  const now = nowMs();

  // If lockout expired and we're at max level, check cooldown for reset
  if (state.lockoutLevel === 3 && state.lockoutUntil && now >= state.lockoutUntil) {
    const cooldownExpired = now - (state.lastAttempt || 0) > RESET_COOLDOWN_MS;
    if (cooldownExpired) {
      await resetThrottle(identifier, kind);
      return { locked: false, remainingSeconds: 0, level: 0, failedCount: 0 };
    }
    // Keep the account/IP locked through the full clean-period cooldown.
    return {
      locked: true,
      remainingSeconds: Math.ceil(
        (state.lastAttempt + RESET_COOLDOWN_MS - now) / 1000
      ),
      level: 3,
      failedCount: state.failedCount,
      retained: true,
    };
  }

  if (state.lockoutUntil && now < state.lockoutUntil) {
    return {
      locked: true,
      remainingSeconds: Math.ceil((state.lockoutUntil - now) / 1000),
      level: state.lockoutLevel,
      failedCount: state.failedCount,
    };
  }

  // Lockout expired, not at max level: reset to 0 failures but keep level info for display
  if (state.lockoutUntil && now >= state.lockoutUntil) {
    return {
      locked: false,
      remainingSeconds: 0,
      level: state.lockoutLevel,
      failedCount: state.failedCount,
      lockoutExpired: true,
    };
  }

  return {
    locked: false,
    remainingSeconds: 0,
    level: state.lockoutLevel,
    failedCount: state.failedCount,
  };
}

/** Record a failed login attempt. Returns { locked, remainingSeconds, level, failedCount }. */
export async function recordFailure(identifier, kind) {
  if (!isDatabaseConfigured()) {
    return { locked: false, remainingSeconds: 0, level: 0, failedCount: 0 };
  }

  const client = getSupabaseClient();

  // Upsert to get or create the row
  const { data: existing, error: readError } = await client
    .from("login_attempts")
    .select("*")
    .eq("identifier", identifier)
    .eq("kind", kind)
    .maybeSingle();
  if (readError) {
    console.warn("[login-throttle] recordFailure read DB error, allowing:", readError.message);
    return { locked: false, remainingSeconds: 0, level: 0, failedCount: 0 };
  }

  const current = normalizeRow(existing);
  const now = nowMs();

  // If currently locked, still count the failure (extends/levels up)
  let { level, count: newCount, lockoutMinutes } = nextLevel(
    current.failedCount,
    current.lockoutLevel
  );

  let lockoutUntil = null;
  if (lockoutMinutes > 0) {
    lockoutUntil = new Date(now + minutesToMs(lockoutMinutes)).toISOString();
  }

  const { error } = await client
    .from("login_attempts")
    .upsert(
      {
        identifier,
        kind,
        failed_count: newCount,
        lockout_until: lockoutUntil,
        lockout_level: level,
        last_attempt: new Date(now).toISOString(),
        updated_at: new Date(now).toISOString(),
      },
      { onConflict: "identifier, kind" }
    );

  if (error) {
    console.warn("[login-throttle] recordFailure write DB error, allowing:", error.message);
    return { locked: false, remainingSeconds: 0, level: 0, failedCount: 0 };
  }

  const locked = lockoutMinutes > 0;
  return {
    locked,
    remainingSeconds: locked ? lockoutMinutes * 60 : 0,
    level,
    failedCount: newCount,
  };
}

/** Reset counters after a successful permitted login. */
export async function resetThrottle(identifier, kind) {
  if (!isDatabaseConfigured()) return;
  const client = getSupabaseClient();
  const now = new Date().toISOString();
  const { error } = await client
    .from("login_attempts")
    .upsert(
      {
        identifier,
        kind,
        failed_count: 0,
        lockout_until: null,
        lockout_level: 0,
        last_attempt: now,
        updated_at: now,
      },
      { onConflict: "identifier, kind" }
    );
  if (error) {
    console.warn("[login-throttle] resetThrottle DB error, allowing:", error.message);
  }
}

/** Get both account and IP throttle state for a login request. */
export async function getThrottleState(email, ip) {
  const [accountState, ipState] = await Promise.all([
    checkThrottle(email, "account"),
    checkThrottle(ip, "ip"),
  ]);
  return { account: accountState, ip: ipState };
}

export default {
  checkThrottle,
  recordFailure,
  resetThrottle,
  getThrottleState,
};
