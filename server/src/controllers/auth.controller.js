import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import env from "../config/env.js";
import { generateCaptcha, verifyCaptcha } from "../services/captcha.service.js";
import { createResetToken, verifyAndResetPassword, changePassword as changeUserPassword } from "../services/password-reset.service.js";
import { verifyAltchaPayload } from "../services/altcha.service.js";
import { ensureOwnerUser } from "../services/user.service.js";
import { loadUserByEmail } from "../services/permission.service.js";
import { verifyPassword } from "../services/password.service.js";
import loginThrottle from "../services/login-throttle.service.js";
import sessionTimeoutService from "../services/session-timeout.service.js";

async function getCaptcha(request, response, next) {
  try {
    const captcha = generateCaptcha();
    response.json(captcha);
  } catch (error) {
    next(error);
  }
}

async function login(request, response, next) {
  try {
    const { email, password, altcha } = request.validated;
    const ip = request.ip || request.connection?.remoteAddress || "unknown";

    const isAltchaValid = await verifyAltchaPayload(altcha);
    if (!isAltchaValid) {
      return next(
        Object.assign(new Error("Invalid or expired security check. Please try again."), {
          statusCode: 422,
          code: "INVALID_ALTCHA",
          fields: { altcha: "Please complete the security check again." },
        })
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const recordFailedLogin = async () => {
      await loginThrottle.recordFailure(normalizedEmail, "account");
      await loginThrottle.recordFailure(ip, "ip");
    };

    // 1) Owner login — unchanged env credential check.
    const emailMatches = safeEqual(normalizedEmail, env.auth.email);
    const passwordMatches = safeEqual(String(password).trim(), env.auth.password);

    if (emailMatches && passwordMatches) {
      const owner = await ensureOwnerUser();
      await loginThrottle.resetThrottle(normalizedEmail, "account");
      await loginThrottle.resetThrottle(ip, "ip");
      const ownerId = owner?.id ?? "owner";
      const sid = await sessionTimeoutService.createSession(ownerId, owner?.workspace_id ?? null);
      const token = jwt.sign(
        { sub: env.auth.email, uid: ownerId, sid, role: "owner" },
        env.auth.secret,
        { expiresIn: env.auth.tokenTtlSeconds }
      );
      const sessionInfo = await sessionTimeoutService.getSessionInfo(sid);
      return response.json({
        token,
        user: {
          id: ownerId,
          email: env.auth.email,
          name: "Owner",
          role: "owner",
          workspaceId: owner?.workspace_id ?? null,
        },
        expiresInSeconds: env.auth.tokenTtlSeconds,
        session: {
          idleTtlMinutes: sessionInfo?.idleTtlMinutes ?? env.session.ttlMinutes,
          warningMinutes: sessionInfo?.warningMinutes ?? env.session.warningMinutes,
          absoluteExpiresAt: sessionInfo?.absoluteExpiresAt ?? null,
        },
      });
    }

    // 2) Employee login — verified against the stored scrypt hash.
    const user = await loadUserByEmail(normalizedEmail);
    if (!user || user.is_active === false) {
      await recordFailedLogin();
      return next(
        Object.assign(new Error("Invalid email or password"), {
          statusCode: 401,
          code: "INVALID_CREDENTIALS",
        })
      );
    }

    const passwordOk = await verifyPassword(String(password).trim(), user.password_hash);
    if (!passwordOk) {
      await recordFailedLogin();
      return next(
        Object.assign(new Error("Invalid email or password"), {
          statusCode: 401,
          code: "INVALID_CREDENTIALS",
        })
      );
    }

    await loginThrottle.resetThrottle(normalizedEmail, "account");
    await loginThrottle.resetThrottle(ip, "ip");
    const sid = await sessionTimeoutService.createSession(user.id, user.workspace_id ?? null);

    const token = jwt.sign(
      { sub: user.email, uid: user.id, sid, role: user.role === "owner" ? "owner" : "employee" },
      env.auth.secret,
      { expiresIn: env.auth.tokenTtlSeconds }
    );
    const sessionInfo = await sessionTimeoutService.getSessionInfo(sid);

    return response.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name ?? "",
        role: user.role === "owner" ? "owner" : "employee",
        workspaceId: user.workspace_id ?? null,
      },
      expiresInSeconds: env.auth.tokenTtlSeconds,
      session: {
        idleTtlMinutes: sessionInfo?.idleTtlMinutes ?? env.session.ttlMinutes,
        warningMinutes: sessionInfo?.warningMinutes ?? env.session.warningMinutes,
        absoluteExpiresAt: sessionInfo?.absoluteExpiresAt ?? null,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function keepalive(request, response, next) {
  try {
    const sid = request.user?.sid;
    const expired = await sessionTimeoutService.checkSession(sid);
    if (expired) {
      return next(
        Object.assign(new Error("Session expired due to inactivity. Please sign in again."), {
          statusCode: 401,
          code: "SESSION_EXPIRED",
        })
      );
    }
    await sessionTimeoutService.recordActivity(sid);
    const info = await sessionTimeoutService.getSessionInfo(sid);
    return response.json({
      ok: true,
      remainingSeconds: info?.remainingSeconds ?? env.session.ttlMinutes * 60,
      idleTtlMinutes: info?.idleTtlMinutes ?? env.session.ttlMinutes,
      warningMinutes: info?.warningMinutes ?? env.session.warningMinutes,
      absoluteExpiresAt: info?.absoluteExpiresAt ?? null,
    });
  } catch (error) {
    return next(error);
  }
}

async function logout(request, response, next) {
  try {
    await sessionTimeoutService.revokeSession(request.user?.sid);
    response.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

async function forgotPassword(request, response, next) {
  try {
    const { email } = request.validated;
    const result = await createResetToken(email);
    response.json(result);
  } catch (error) {
    next(error);
  }
}

async function resetPassword(request, response, next) {
  try {
    const { email, resetToken, newPassword } = request.validated;
    const result = await verifyAndResetPassword(email, resetToken, newPassword);
    const account = await loadUserByEmail(String(email).trim().toLowerCase()).catch(() => null);
    if (account?.id) {
      await sessionTimeoutService.revokeAllForUser(account.id).catch(() => {});
    }
    response.json(result);
  } catch (error) {
    next(error);
  }
}

async function changePassword(request, response, next) {
  try {
    const { currentPassword, newPassword } = request.body;
    if (!currentPassword || !newPassword) {
      return next(
        Object.assign(new Error("Current password and new password are required"), {
          statusCode: 422,
        })
      );
    }
    const result = await changeUserPassword(request.user, currentPassword, newPassword);
    await sessionTimeoutService
      .revokeAllForUser(request.user.uid, { exceptSid: request.user.sid })
      .catch(() => {});
    response.json(result);
  } catch (error) {
    next(error);
  }
}

function safeEqual(a, b) {
  const bufferA = Buffer.from(String(a));
  const bufferB = Buffer.from(String(b));
  if (bufferA.length !== bufferB.length) {
    crypto.timingSafeEqual(bufferA, bufferA);
    return false;
  }
  return crypto.timingSafeEqual(bufferA, bufferB);
}

export default { getCaptcha, login, keepalive, logout, forgotPassword, resetPassword, changePassword };