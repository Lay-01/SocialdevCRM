/**
 * Pure permission logic (no React, no storage).
 *
 * Mirrors server/src/config/modules.js. The backend is the source of truth —
 * these helpers only drive UI visibility/UX. Never rely on them for security.
 *
 * Levels: none < read < edit < full.
 * Actions: read (rank 1), write/edit/create (rank 2), delete (rank 3).
 */

export const MODULES = [
  { key: "leads", label: "Leads" },
  { key: "clients", label: "Clients" },
  { key: "projects", label: "Projects" },
  { key: "follow_ups", label: "Follow-ups" },
  { key: "payments", label: "Billing & Payments" },
  { key: "expenses", label: "Expenses" },
  { key: "finance", label: "Finance" },
  { key: "analytics", label: "Analytics" },
  { key: "documents", label: "Documents" },
  { key: "sheets", label: "Sheets" },
  { key: "reminders", label: "Reminders" },
  { key: "bills", label: "Invoices" },
  { key: "writing_assistant", label: "Writing Assistant" },
  { key: "office", label: "Office" },
];

export const MODULE_KEYS = MODULES.map((module) => module.key);

export const PERMISSION_LEVELS = [
  { value: "read", label: "Read Only", hint: "View records" },
  { value: "edit", label: "Read + Edit", hint: "View, create & edit" },
  { value: "full", label: "Full Access", hint: "View, create, edit & delete" },
];

export const LEVEL_RANK = { none: 0, read: 1, edit: 2, full: 3 };

export function levelRank(level) {
  return LEVEL_RANK[level] ?? 0;
}

export function levelSatisfies(level, action = "read") {
  const required = action === "delete" ? 3 : action === "write" || action === "edit" || action === "create" ? 2 : 1;
  return levelRank(level) >= required;
}

export function isOwnerUser(user) {
  return Boolean(user && user.role === "owner");
}

/** Drop unknown modules and invalid levels. Fails closed (empty = no access). */
export function sanitizePermissions(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const clean = {};
  for (const key of MODULE_KEYS) {
    const level = raw[key];
    if (level === "read" || level === "edit" || level === "full") clean[key] = level;
  }
  return clean;
}

/**
 * Pure evaluator: True when `user` may perform `action` on `moduleKey`.
 * Owner (server-issued role) always passes. Everyone else is decided solely
 * by their sanitized per-module level.
 */
export function userCan(user, moduleKey, action = "read") {
  if (!user || typeof user !== "object") return false;
  if (isOwnerUser(user)) return true;
  const level = sanitizePermissions(user.permissions)[moduleKey];
  return levelSatisfies(level, action);
}

export default { MODULES, MODULE_KEYS, PERMISSION_LEVELS, LEVEL_RANK, levelRank, levelSatisfies, isOwnerUser, sanitizePermissions, userCan };
