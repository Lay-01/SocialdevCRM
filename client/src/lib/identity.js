/**
 * Reactive current-user identity store (role + module permissions).
 *
 * Backed by the persisted user (localStorage via services/api) and kept in
 * sync across the app with useSyncExternalStore.
 *
 * Hydration is FAIL-CLOSED: until /team/me has succeeded (or definitively
 * failed) for the current token, `hydrated` is false and protected routes
 * render a loading state instead of trusting localStorage. On any hydration
 * failure the identity is stripped to an unprivileged employee with no
 * permissions; a 401 clears the session entirely. A sequence guard drops
 * stale responses that resolve after logout / re-login / newer hydrations.
 */

import { useSyncExternalStore } from "react";
import {
  getStoredUser,
  setStoredUser,
  setSessionPolicy,
  isDemoMode,
  getToken,
} from "@/services/api";
import { getMe } from "@/services/team";

let listeners = new Set();
let hydrateSeq = 0;

let state = {
  user: getStoredUser(),
  // Demo identity is local by definition; live identity must be server-hydrated.
  hydrated: isDemoMode() || !getToken(),
};

function applyIdentity(user, hydrated) {
  setStoredUser(user);
  state = { user: getStoredUser(), hydrated };
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getStateSnapshot() {
  return state;
}

function getServerStateSnapshot() {
  return state;
}

/** Unprivileged identity used whenever server authorization cannot be confirmed. */
export function failClosedIdentity(user) {
  const base = user && typeof user === "object" ? user : {};
  return {
    id: base.id,
    email: typeof base.email === "string" ? base.email : "",
    name: typeof base.name === "string" ? base.name : "",
    role: "employee",
    permissions: {},
    ...(base.workspaceId ? { workspaceId: base.workspaceId } : {}),
  };
}

/** Persist a new identity and publish it. Invalidates any in-flight hydration. */
export function setIdentity(user, hydrated = false) {
  hydrateSeq += 1;
  if (!user) {
    setStoredUser(null);
    state = { user: null, hydrated: false };
    for (const listener of listeners) listener();
    return;
  }
  applyIdentity(user, hydrated);
}

/** Clear identity (logout). Invalidates any in-flight hydration. */
export function resetIdentity() {
  hydrateSeq += 1;
  setStoredUser(null);
  state = { user: null, hydrated: false };
  for (const listener of listeners) listener();
}

export function isIdentityHydrated() {
  return state.hydrated;
}

/**
 * Load fresh identity from the backend (live mode only).
 * Returns the settled identity, or null when there is no live session.
 * Never throws for authorization failures — they settle fail-closed.
 */
export async function hydrateIdentity() {
  if (isDemoMode()) {
    state = { user: getStoredUser(), hydrated: true };
    return state.user;
  }
  if (!getToken()) {
    state = { user: null, hydrated: false };
    return null;
  }

  const seq = (hydrateSeq += 1);
  const tokenAtStart = getToken();
  try {
    const me = await getMe();
    if (seq !== hydrateSeq || getToken() !== tokenAtStart) return state.user;
    if (me?.session) setSessionPolicy(me.session);
    const merged = { ...getStoredUser(), ...me, permissions: me?.permissions ?? {} };
    delete merged.isOwner;
    applyIdentity(merged, true);
    return state.user;
  } catch (error) {
    if (seq !== hydrateSeq || getToken() !== tokenAtStart) return state.user;
    if (error?.statusCode === 401) {
      resetIdentity();
      return null;
    }
    // Fail closed: no server-confirmed privileges until a retry succeeds.
    applyIdentity(failClosedIdentity(getStoredUser()), true);
    return state.user;
  }
}

export function useIdentityState() {
  return useSyncExternalStore(subscribe, getStateSnapshot, getServerStateSnapshot);
}

export function useIdentity() {
  return useIdentityState().user;
}
