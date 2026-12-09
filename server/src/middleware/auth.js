import jwt from "jsonwebtoken";
import env from "../config/env.js";
import { isDatabaseConfigured } from "../config/supabase.js";
import { loadUserById, loadUserByEmail, getPermissions, ownerPermissions } from "../services/permission.service.js";

/**
 * Bearer-token authentication.
 *
 * The JWT only proves *identity* (subject email + user id). Role, active state
 * and permissions are ALWAYS re-loaded from the database on every request so a
 * stale token can never retain escalated or revoked access. When no database is
 * configured, the env owner is still honoured (single-owner offline mode).
 */
export async function requireAuth(request, _response, next) {
  const header = request.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return next(
      Object.assign(new Error("Authentication required"), {
        statusCode: 401,
        code: "UNAUTHORIZED",
      })
    );
  }

  let payload;
  try {
    payload = jwt.verify(token, env.auth.secret);
  } catch {
    return next(
      Object.assign(new Error("Session expired — please sign in again"), {
        statusCode: 401,
        code: "TOKEN_INVALID",
      })
    );
  }

  const email = String(payload.sub ?? "").toLowerCase();
  const uid = payload.uid ?? null;
  const sid = typeof payload.sid === "string" ? payload.sid : null;

  try {
    let user = null;
    if (isDatabaseConfigured()) {
      user = uid ? await loadUserById(uid) : await loadUserByEmail(email);
      // Fallback for legacy tokens that only carry `sub`.
      if (!user && email === env.auth.email) {
        user = await loadUserByEmail(email);
      }
    }

    if (!user) {
      // No DB row: only the configured owner may proceed (offline/owner mode).
      if (email === env.auth.email) {
        request.user = {
          uid: uid ?? "owner",
          sid,
          email,
          role: "owner",
          name: "Owner",
          workspaceId: null,
          permissions: ownerPermissions(),
          isOwner: true,
        };
        return next();
      }
      return next(
        Object.assign(new Error("Authentication required"), {
          statusCode: 401,
          code: "UNAUTHORIZED",
        })
      );
    }

    if (user.is_active === false) {
      return next(
        Object.assign(new Error("This account has been deactivated. Contact your owner."), {
          statusCode: 403,
          code: "ACCOUNT_DEACTIVATED",
        })
      );
    }

    const role = user.role === "owner" ? "owner" : "employee";
    const permissions = await getPermissions(user.id, role);

    request.user = {
      uid: user.id,
      sid,
      email: user.email,
      role,
      name: user.name ?? "",
      workspaceId: user.workspace_id ?? null,
      permissions,
      isOwner: role === "owner",
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

export default { requireAuth };