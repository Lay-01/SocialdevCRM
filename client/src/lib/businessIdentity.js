/**
 * Centralized CRM business identity store.
 *
 * Single source of truth for workspace branding:
 *   - businessName  (workspace / CRM name)
 *   - businessLogo  (data URL of uploaded logo, or "")
 *   - phone / currency / weekStart (business preferences)
 *
 * Persisted in localStorage under a key scoped to the authenticated user so
 * different accounts/workspaces never share profile data. Uses
 * useSyncExternalStore so any mounted consumer (Sidebar, Header, AppShell,
 * Settings) re-renders immediately when the profile is saved.
 *
 * Owner identity (email) is NOT stored here — it is derived from the
 * authenticated session via getUserEmail() so it can never be stale or
 * hand-edited.
 */

import { useSyncExternalStore } from "react";
import { getUserEmail } from "@/services/api";

const BASE_KEY = "tsd_crm_settings";

export const DEFAULTS = {
  businessName: "The Social Dev",
  businessLogo: "",
  phone: "",
  currency: "INR",
  weekStart: "monday",
};

/* -------------------------- scoped storage key -------------------------- */

function scopeKey() {
  const email = getUserEmail().trim().toLowerCase();
  return email ? `${BASE_KEY}::${email}` : BASE_KEY;
}

function readRaw(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/* ---------------------- stable snapshot caching ------------------------- */
/* useSyncExternalStore requires getSnapshot to return a referentially stable
   value between renders unless the data changed, otherwise React loops. */

let cachedKey = null;
let cachedSnapshot = null;

function normalize(data) {
  return {
    businessName: data?.businessName ?? DEFAULTS.businessName,
    businessLogo: data?.businessLogo ?? DEFAULTS.businessLogo,
    phone: data?.phone ?? DEFAULTS.phone,
    currency: data?.currency ?? DEFAULTS.currency,
    weekStart: data?.weekStart ?? DEFAULTS.weekStart,
  };
}

function invalidate() {
  cachedKey = null;
  cachedSnapshot = null;
}

function readStore() {
  const key = scopeKey();
  if (cachedSnapshot && cachedKey === key) return cachedSnapshot;

  let data = readRaw(key);
  // Migrate legacy unscoped settings into the user-scoped key on first read.
  if (!data && key !== BASE_KEY) {
    const legacy = readRaw(BASE_KEY);
    if (legacy) {
      data = legacy;
      try {
        localStorage.setItem(key, JSON.stringify(normalize(legacy)));
      } catch {
        // ignore quota / storage failures
      }
    }
  }

  cachedKey = key;
  cachedSnapshot = normalize(data);
  return cachedSnapshot;
}

function getServerSnapshot() {
  return DEFAULTS;
}

/* ------------------------------ subscribe ------------------------------- */

function subscribe(callback) {
  const handler = (event) => {
    // Real "storage" events carry a key; our manual same-tab notify has none.
    if (!event || !event.key || event.key.startsWith(BASE_KEY)) {
      invalidate();
      callback();
    }
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

/* ------------------------------ mutations ------------------------------- */

function writeStore(patch) {
  try {
    const next = { ...readStore(), ...patch };
    localStorage.setItem(scopeKey(), JSON.stringify(next));
  } catch {
    // ignore quota / storage failures
  }
  invalidate();
  window.dispatchEvent(new Event("storage"));
}

export function useBusinessIdentity() {
  return useSyncExternalStore(subscribe, readStore, getServerSnapshot);
}

export function getBusinessIdentity() {
  return readStore();
}

export function updateBusinessIdentity(patch) {
  writeStore(patch);
}

export function resetBusinessIdentity() {
  writeStore({ ...DEFAULTS });
}

/** Two-letter avatar fallback derived from the workspace name. */
export function businessInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}