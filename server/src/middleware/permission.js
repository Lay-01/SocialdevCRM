import { levelSatisfies } from "../config/modules.js";

/**
 * Backend authorization. Must run after requireAuth (request.user populated).
 *
 * The owner always passes. Employees pass only when their stored level for the
 * module satisfies the requested action:
 *   read   → level read | edit | full
 *   write  → level edit | full
 *   delete → level full
 *
 * This is the authoritative gate — UI hiding is only a convenience.
 */
export function requirePermission(moduleKey, action = "read") {
  return (request, _response, next) => {
    const user = request.user;
    if (!user) {
      return next(
        Object.assign(new Error("Authentication required"), {
          statusCode: 401,
          code: "UNAUTHORIZED",
        })
      );
    }

    if (user.role === "owner") return next();

    const level = user.permissions?.[moduleKey];
    if (!level || !levelSatisfies(level, action)) {
      return next(
        Object.assign(new Error("You do not have permission to perform this action."), {
          statusCode: 403,
          code: "FORBIDDEN",
        })
      );
    }
    return next();
  };
}

/** Owner-only gate (team management, security settings, destructive resets). */
export function requireOwner(request, _response, next) {
  const user = request.user;
  if (!user) {
    return next(
      Object.assign(new Error("Authentication required"), {
        statusCode: 401,
        code: "UNAUTHORIZED",
      })
    );
  }
  if (user.role !== "owner") {
    return next(
      Object.assign(new Error("Only the workspace owner can perform this action."), {
        statusCode: 403,
        code: "OWNER_ONLY",
      })
    );
  }
  return next();
}

export default { requirePermission, requireOwner };