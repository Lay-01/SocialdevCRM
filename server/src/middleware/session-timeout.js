/**
 * Session timeout enforcement middleware.
 *
 * Runs after requireAuth. Fail-closed: requests whose JWT carries no valid
 * persistent session (missing sid, revoked, idle-expired, or past absolute
 * expiry) are rejected with 401 SESSION_EXPIRED. Ordinary API traffic does
 * NOT refresh activity — only POST /auth/keepalive (genuine user activity
 * reported by the client) does that.
 */

import sessionTimeoutService from "../services/session-timeout.service.js";

export async function sessionTimeoutMiddleware(request, _response, next) {
  try {
    const user = request.user;
    if (!user) {
      return next(
        Object.assign(new Error("Authentication required"), {
          statusCode: 401,
          code: "UNAUTHORIZED",
        })
      );
    }

    const expired = await sessionTimeoutService.checkSession(user.sid);
    if (expired) {
      return next(
        Object.assign(new Error("Session expired due to inactivity. Please sign in again."), {
          statusCode: 401,
          code: "SESSION_EXPIRED",
        })
      );
    }

    return next();
  } catch (error) {
    return next(error);
  }
}

export default { sessionTimeoutMiddleware };
