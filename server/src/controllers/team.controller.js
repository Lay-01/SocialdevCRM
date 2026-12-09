import teamService from "../services/user.service.js";
import sessionTimeoutService from "../services/session-timeout.service.js";

/** Owner-only team management + self identity for every authenticated user. */

async function me(request, response, next) {
  try {
    const user = request.user;
    const sessionInfo = await sessionTimeoutService.getSessionInfo(user.sid).catch(() => null);
    const policy = sessionTimeoutService.sessionPolicy();
    response.json({
      id: user.uid,
      email: user.email,
      name: user.name ?? "",
      role: user.role,
      isOwner: user.role === "owner",
      workspaceId: user.workspaceId ?? null,
      permissions: user.permissions ?? {},
      session: {
        idleTtlMinutes: sessionInfo?.idleTtlMinutes ?? policy.idleTtlMinutes,
        warningMinutes: sessionInfo?.warningMinutes ?? policy.warningMinutes,
        absoluteExpiresAt: sessionInfo?.absoluteExpiresAt ?? null,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function list(request, response, next) {
  try {
    response.json(await teamService.listUsers());
  } catch (error) {
    next(error);
  }
}

async function create(request, response, next) {
  try {
    const user = await teamService.createEmployee(request.validated);
    response.status(201).json(user);
  } catch (error) {
    next(error);
  }
}

async function update(request, response, next) {
  try {
    const updated = await teamService.updateUser(request.params.id, request.validated);
    if (updated?.isActive === false || updated?.is_active === false) {
      await sessionTimeoutService.revokeAllForUser(request.params.id).catch(() => {});
    }
    response.json(updated);
  } catch (error) {
    next(error);
  }
}

async function resetPassword(request, response, next) {
  try {
    const result = await teamService.resetUserPassword(request.params.id, request.validated.newPassword);
    await sessionTimeoutService.revokeAllForUser(request.params.id).catch(() => {});
    response.json(result);
  } catch (error) {
    next(error);
  }
}

async function remove(request, response, next) {
  try {
    const result = await teamService.deleteUser(request.params.id, request.user.uid);
    await sessionTimeoutService.revokeAllForUser(request.params.id).catch(() => {});
    response.json(result);
  } catch (error) {
    next(error);
  }
}

export default { me, list, create, update, resetPassword, remove };