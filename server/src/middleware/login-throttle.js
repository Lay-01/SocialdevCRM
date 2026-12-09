/**
 * Login throttling middleware.
 *
 * Checks both account-based (email) and IP-based rate limit state before
 * allowing a login attempt. If either is locked out, returns 429 with the
 * remaining lockout time so the UI can show a countdown and disable submit.
 *
 * Must run after `validate` so `request.validated.email` is available.
 */

import loginThrottle from "../services/login-throttle.service.js";

export function loginThrottleMiddleware(request, _response, next) {
  const email = String(request.validated?.email ?? "").trim().toLowerCase();
  const ip = request.ip || request.connection?.remoteAddress || "unknown";

  if (!email) {
    return next();
  }

  (async () => {
    try {
      const { account, ip: ipState } = await loginThrottle.getThrottleState(email, ip);

      const locked = account.locked || ipState.locked;
      if (!locked) {
        return next();
      }

      // Use the longer remaining time of the two
      const remainingSeconds = Math.max(
        account.remainingSeconds || 0,
        ipState.remainingSeconds || 0
      );
      const level = Math.max(account.level || 0, ipState.level || 0);

      return next(
        Object.assign(
          new Error("Too many failed login attempts. Please try again later."),
          {
            statusCode: 429,
            code: "LOGIN_LOCKED",
            fields: {
              _lockout: {
                remainingSeconds,
                level,
                accountLocked: account.locked,
                ipLocked: ipState.locked,
              },
            },
          }
        )
      );
    } catch (error) {
      // Fail open: if the throttle service errors (e.g., DB down), allow the
      // login attempt rather than blocking all logins. The owner can still
      // authenticate in offline mode.
      return next();
    }
  })();
}

export default { loginThrottleMiddleware };
