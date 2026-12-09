/**
 * Canonical CRM module registry.
 *
 * These keys map 1:1 to existing CRM features (see client/src/lib/navigation.js).
 * They are the unit of permission assignment: the owner grants each employee a
 * level per module. Backend route groups reference these keys via
 * requirePermission(moduleKey, action).
 *
 * Levels:
 *   read  → view only
 *   edit  → view + create + edit (no delete)
 *   full  → view + create + edit + delete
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

export const PERMISSION_LEVELS = ["read", "edit", "full"];

const LEVEL_RANK = { none: 0, read: 1, edit: 2, full: 3 };

/** True when `level` satisfies the requested `action` (read | write | delete). */
export function levelSatisfies(level, action) {
  const required = action === "delete" ? 3 : action === "write" ? 2 : 1;
  return (LEVEL_RANK[level] ?? 0) >= required;
}

export default { MODULES, MODULE_KEYS, PERMISSION_LEVELS, levelSatisfies };