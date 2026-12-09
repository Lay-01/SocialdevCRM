import getSupabaseClient, { isDatabaseConfigured } from "../config/supabase.js";
import env from "../config/env.js";
import { MODULE_KEYS, PERMISSION_LEVELS } from "../config/modules.js";
import { hashPassword } from "./password.service.js";

/**
 * Team & user management (owner-only operations).
 *
 * Trust model: ownership is the `role='owner'` row tied to the workspace — never
 * a frontend flag or email string. Employees are `role='employee'` rows in the
 * same workspace and share all CRM records, constrained by per-module
 * permissions.
 */

function db() {
  return getSupabaseClient();
}

function notConfigured() {
  return Object.assign(
    new Error("Team management requires a configured database."),
    { statusCode: 503, code: "DATABASE_NOT_CONFIGURED" }
  );
}

/** Translate missing-table/column errors into an actionable 503 (migration needed). */
function translateSchemaError(error) {
  const code = error?.code ?? "";
  const message = String(error?.message ?? "");
  if (code === "42P01" || code === "42703" || /does not exist/i.test(message)) {
    return Object.assign(
      new Error(
        "Team management requires a database schema update. Run server/supabase/schema.sql against your Supabase project, then reload."
      ),
      { statusCode: 503, code: "SCHEMA_NOT_APPLIED" }
    );
  }
  return error;
}

function sanitizePermissions(input) {
  const out = {};
  if (!input || typeof input !== "object") return out;
  for (const key of MODULE_KEYS) {
    const level = input[key];
    if (PERMISSION_LEVELS.includes(level)) out[key] = level;
  }
  return out;
}

/** Ensure the owner user + workspace exist. Returns the owner row or null. */
export async function ensureOwnerUser() {
  if (!isDatabaseConfigured()) return null;
  try {
    return await ensureOwnerUserInner();
  } catch (error) {
    // Connection errors (ENOTFOUND, ECONNREFUSED, ETIMEDOUT, fetch failed)
    // → allow offline mode (return null) so owner can still authenticate
    const msg = String(error?.message ?? "");
    const code = error?.code ?? "";
    if (
      code === "ENOTFOUND" ||
      code === "ECONNREFUSED" ||
      code === "ETIMEDOUT" ||
      /fetch failed|network|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(msg)
    ) {
      return null;
    }
    // Schema errors (table/column missing) → surface actionable 503
    throw translateSchemaError(error);
  }
}

async function ensureOwnerUserInner() {
  const client = db();
  const ownerEmail = env.auth.email;

  let { data: workspace } = await client
    .from("workspaces")
    .select("id")
    .eq("owner_email", ownerEmail)
    .maybeSingle();

  if (!workspace) {
    const { data: created } = await client
      .from("workspaces")
      .insert({ name: "The Social Dev", owner_email: ownerEmail })
      .select("id")
      .single();
    workspace = created;
  }

  const { data: existing } = await client
    .from("users")
    .select("id, role")
    .eq("email", ownerEmail)
    .maybeSingle();

  if (existing) {
    if (existing.role !== "owner") {
      await client.from("users").update({ role: "owner" }).eq("id", existing.id);
    }
    return { id: existing.id, role: "owner", workspace_id: workspace?.id ?? null };
  }

  const passwordHash = await hashPassword(env.auth.password);
  const { data: owner, error: insertError } = await client
    .from("users")
    .insert({
      email: ownerEmail,
      name: "Owner",
      role: "owner",
      is_active: true,
      workspace_id: workspace?.id ?? null,
      password_hash: passwordHash,
    })
    .select("id, role, workspace_id")
    .single();

  if (insertError) {
    // Concurrent insert (unique email) — re-fetch the now-existing owner row.
    const { data: raced } = await client
      .from("users")
      .select("id, role, workspace_id")
      .eq("email", ownerEmail)
      .maybeSingle();
    return raced ?? null;
  }

  return owner;
}

/** List every user in the owner's workspace with their permissions (no hashes). */
export async function listUsers() {
  if (!isDatabaseConfigured()) throw notConfigured();
  const client = db();

  const owner = await ensureOwnerUser();
  const workspaceId = owner?.workspace_id ?? null;

  let query = client
    .from("users")
    .select("id, email, name, role, is_active, tags, created_at, workspace_id")
    .order("created_at", { ascending: true });
  if (workspaceId) query = query.eq("workspace_id", workspaceId);

  const { data: users, error } = await query;
  if (error) throw translateSchemaError(error);
  const { data: perms } = await client
    .from("user_permissions")
    .select("user_id, module, level");

  const byUser = new Map();
  for (const row of perms ?? []) {
    if (!byUser.has(row.user_id)) byUser.set(row.user_id, {});
    byUser.get(row.user_id)[row.module] = row.level;
  }

  return (users ?? []).map((user) => ({
    id: user.id,
    email: user.email,
    name: user.name ?? "",
    role: user.role,
    isActive: user.is_active,
    tags: user.tags ?? "",
    workspaceId: user.workspace_id,
    createdAt: user.created_at,
    permissions: user.role === "owner" ? undefined : byUser.get(user.id) ?? {},
    isOwner: user.role === "owner",
  }));
}

/** Create an employee account with an initial password + module permissions. */
export async function createEmployee({ name, email, password, permissions, tags }) {
  if (!isDatabaseConfigured()) throw notConfigured();
  const client = db();

  const normalizedEmail = String(email).trim().toLowerCase();

  const { data: duplicate } = await client
    .from("users")
    .select("id")
    .eq("email", normalizedEmail)
    .maybeSingle();
  if (duplicate) {
    throw Object.assign(new Error("An account with this email already exists."), {
      statusCode: 409,
      code: "EMAIL_IN_USE",
    });
  }

  const owner = await ensureOwnerUser();
  const passwordHash = await hashPassword(password);

  const { data: user, error } = await client
    .from("users")
    .insert({
      email: normalizedEmail,
      name: String(name ?? "").trim() || null,
      role: "employee",
      is_active: true,
      tags: String(tags ?? "").trim() || null,
      workspace_id: owner?.workspace_id ?? null,
      password_hash: passwordHash,
    })
    .select("id, email, name, role, is_active, tags, created_at, workspace_id")
    .single();
  if (error) throw error;

  const clean = sanitizePermissions(permissions);
  const rows = Object.entries(clean).map(([module, level]) => ({
    user_id: user.id,
    module,
    level,
  }));
  if (rows.length > 0) {
    const { error: permError } = await client.from("user_permissions").insert(rows);
    if (permError) throw permError;
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name ?? "",
    role: user.role,
    isActive: user.is_active,
    tags: user.tags ?? "",
    createdAt: user.created_at,
    permissions: clean,
    isOwner: false,
  };
}

/** Update an employee's name / active state / permissions / tags. Owner is immutable. */
export async function updateUser(id, { name, isActive, permissions, tags }) {
  if (!isDatabaseConfigured()) throw notConfigured();
  const client = db();

  const { data: target } = await client
    .from("users")
    .select("id, role")
    .eq("id", id)
    .maybeSingle();
  if (!target) {
    throw Object.assign(new Error("User not found"), { statusCode: 404 });
  }
  if (target.role === "owner") {
    throw Object.assign(new Error("The owner account cannot be modified."), {
      statusCode: 403,
      code: "OWNER_IMMUTABLE",
    });
  }

  const updates = {};
  if (name !== undefined) updates.name = String(name).trim() || null;
  if (isActive !== undefined) updates.is_active = Boolean(isActive);
  if (tags !== undefined) updates.tags = String(tags).trim() || null;
  if (Object.keys(updates).length > 0) {
    const { error } = await client.from("users").update(updates).eq("id", id);
    if (error) throw error;
  }

  if (permissions !== undefined) {
    const clean = sanitizePermissions(permissions);
    const { error: clearError } = await client
      .from("user_permissions")
      .delete()
      .eq("user_id", id);
    if (clearError) throw clearError;
    const rows = Object.entries(clean).map(([module, level]) => ({
      user_id: id,
      module,
      level,
    }));
    if (rows.length > 0) {
      const { error: permError } = await client.from("user_permissions").insert(rows);
      if (permError) throw permError;
    }
  }

  return { success: true, id };
}

/** Owner resets an employee's password. */
export async function resetUserPassword(id, newPassword) {
  if (!isDatabaseConfigured()) throw notConfigured();
  const client = db();

  const { data: target } = await client
    .from("users")
    .select("id, role")
    .eq("id", id)
    .maybeSingle();
  if (!target) {
    throw Object.assign(new Error("User not found"), { statusCode: 404 });
  }
  if (target.role === "owner") {
    throw Object.assign(new Error("The owner password is managed via account security."), {
      statusCode: 403,
      code: "OWNER_IMMUTABLE",
    });
  }

  const passwordHash = await hashPassword(newPassword);
  const { error } = await client
    .from("users")
    .update({ password_hash: passwordHash })
    .eq("id", id);
  if (error) throw error;

  return { success: true, id };
}

/** Remove an employee. Owner and self-deletion are blocked. */
export async function deleteUser(id, actingUserId) {
  if (!isDatabaseConfigured()) throw notConfigured();
  const client = db();

  const { data: target } = await client
    .from("users")
    .select("id, role")
    .eq("id", id)
    .maybeSingle();
  if (!target) {
    throw Object.assign(new Error("User not found"), { statusCode: 404 });
  }
  if (target.role === "owner") {
    throw Object.assign(new Error("The owner account cannot be removed."), {
      statusCode: 403,
      code: "OWNER_IMMUTABLE",
    });
  }
  if (actingUserId && String(actingUserId) === String(id)) {
    throw Object.assign(new Error("You cannot remove your own account."), {
      statusCode: 400,
      code: "SELF_DELETE",
    });
  }

  const { error } = await client.from("users").delete().eq("id", id);
  if (error) throw error;

  return { success: true, id };
}

export default {
  ensureOwnerUser,
  listUsers,
  createEmployee,
  updateUser,
  resetUserPassword,
  deleteUser,
};