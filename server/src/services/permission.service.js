import getSupabaseClient, { isDatabaseConfigured } from "../config/supabase.js";
import { MODULE_KEYS } from "../config/modules.js";

/** Authorization data is read from the database for every request. */

/** Full-access map used for the workspace owner (never persisted per-module). */
export function ownerPermissions() {
  return Object.fromEntries(MODULE_KEYS.map((key) => [key, "full"]));
}

export async function loadUserById(userId) {
  if (!isDatabaseConfigured()) return null;
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("users")
    .select("id, email, name, role, is_active, workspace_id, password_hash")
    .eq("id", userId)
    .maybeSingle();
  if (error) return null;
  return data ?? null;
}

export async function loadUserByEmail(email) {
  if (!isDatabaseConfigured()) return null;
  const normalized = String(email).trim().toLowerCase();
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("users")
    .select("id, email, name, role, is_active, workspace_id, password_hash")
    .eq("email", normalized)
    .maybeSingle();
  if (error) return null;
  return data ?? null;
}

/** Returns the current { module: level } map for a user. Owner → all full. */
export async function getPermissions(userId, role) {
  if (role === "owner") return ownerPermissions();

  if (!isDatabaseConfigured()) return {};

  const client = getSupabaseClient();
  try {
    const { data, error } = await client
      .from("user_permissions")
      .select("module, level")
      .eq("user_id", userId);

    if (error) throw error;

    const map = {};
    for (const row of data ?? []) {
      if (MODULE_KEYS.includes(row.module)) map[row.module] = row.level;
    }
    return map;
  } catch (error) {
    // Connection errors — return empty permissions (fail closed for employees)
    const msg = String(error?.message ?? "");
    const code = error?.code ?? "";
    if (
      code === "ENOTFOUND" ||
      code === "ECONNREFUSED" ||
      code === "ETIMEDOUT" ||
      /fetch failed|network|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(msg)
    ) {
      return {};
    }
    throw error;
  }
}

export default {
  ownerPermissions,
  loadUserById,
  loadUserByEmail,
  getPermissions,
};