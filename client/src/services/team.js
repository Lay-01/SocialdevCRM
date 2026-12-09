/**
 * Team & user management API (owner-only, live backend only).
 *
 * In demo mode the shared `request` guard rejects live calls, so these never
 * reach production data. The Settings UI additionally hides this section in
 * demo mode.
 */

import request, { isDemoMode } from "./api";

function assertLive() {
  if (isDemoMode()) {
    throw Object.assign(
      new Error("Team management is not available in demo mode."),
      { statusCode: 403, code: "DEMO_MODE" }
    );
  }
}

/** Current authenticated user's identity + module permissions. */
export async function getMe() {
  assertLive();
  return request("/team/me");
}

export async function listUsers() {
  assertLive();
  return request("/team/users");
}

export async function createUser(payload) {
  assertLive();
  return request("/team/users", { method: "POST", body: payload });
}

export async function updateUser(id, payload) {
  assertLive();
  return request(`/team/users/${id}`, { method: "PATCH", body: payload });
}

export async function resetUserPassword(id, newPassword) {
  assertLive();
  return request(`/team/users/${id}/reset-password`, {
    method: "POST",
    body: { newPassword },
  });
}

export async function deleteUser(id) {
  assertLive();
  return request(`/team/users/${id}`, { method: "DELETE" });
}