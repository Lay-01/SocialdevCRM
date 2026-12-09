/**
 * Client-side permission helpers.
 *
 * Pure logic lives in permission-core.js (`userCan(user, moduleKey, action)`).
 * The `usePermissions()` hook exposes a bound `can(moduleKey, action)`.
 * Call sites MUST use exactly one of those two signatures — never mix them.
 */

import { useIdentity } from "@/lib/identity";
import { isOwnerUser, userCan } from "@/lib/permission-core";

export {
  MODULES,
  MODULE_KEYS,
  PERMISSION_LEVELS,
  LEVEL_RANK,
  levelRank,
  levelSatisfies,
  sanitizePermissions,
  userCan,
} from "@/lib/permission-core";

/** Pure evaluator (explicit user). Prefer the hook inside components. */
export function can(user, moduleKey, action = "read") {
  return userCan(user, moduleKey, action);
}

export function isOwner(user) {
  return isOwnerUser(user);
}

/** Read current identity/permissions reactively. */
export function usePermissions() {
  const user = useIdentity();
  return {
    user,
    isOwner: isOwnerUser(user),
    can: (moduleKey, action = "read") => userCan(user, moduleKey, action),
  };
}
