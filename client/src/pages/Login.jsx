import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/components/ui";
import ForgotPasswordModal from "@/components/auth/ForgotPasswordModal";
import { login, getMe } from "@/services";
import { getToken, enterDemo } from "@/services/api";
import { setIdentity } from "@/lib/identity";
import { usePageTitle } from "@/lib/hooks";
import { initSessionTimeout } from "@/lib/session-timeout";
import "@/styles/login.css";
import "altcha";

const LOGIN_IMAGE = "/login-illustration.png";

export default function Login() {
  usePageTitle("Sign in");
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const altchaRef = useRef(null);
  const altchaPayloadRef = useRef("");
  const pollInterval = useRef(null);

  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [lockout, setLockout] = useState(null);

  const authed = Boolean(getToken());

  useEffect(() => {
    if (authed) {
      initSessionTimeout();
      navigate(location.state?.from ?? "/dashboard", { replace: true });
    }
    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
    };
  }, [authed, navigate, location.state]);

  // The Altcha v3 widget keeps its payload in a hidden input inside its
  // shadow DOM, which FormData cannot see. Capture the payload from the
  // widget events instead (with the FormData value kept as a fallback).
  useEffect(() => {
    const widget = altchaRef.current;
    if (!widget) return undefined;
    const onVerified = (event) => {
      const payload = event.detail?.payload;
      if (typeof payload === "string" && payload) {
        altchaPayloadRef.current = payload;
      }
    };
    const onStateChange = (event) => {
      const detail = event.detail ?? {};
      if (detail.state === "verified") {
        if (typeof detail.payload === "string" && detail.payload) {
          altchaPayloadRef.current = detail.payload;
        }
      } else if (detail.state) {
        altchaPayloadRef.current = "";
      }
    };
    widget.addEventListener("verified", onVerified);
    widget.addEventListener("statechange", onStateChange);
    return () => {
      widget.removeEventListener("verified", onVerified);
      widget.removeEventListener("statechange", onStateChange);
    };
  }, []);

  // Poll lockout state to auto-re-enable when expired
  useEffect(() => {
    if (!lockout || lockout.remainingSeconds <= 0) {
      if (pollInterval.current) clearInterval(pollInterval.current);
      return;
    }
    pollInterval.current = setInterval(() => {
      setLockout((prev) => {
        if (!prev || prev.remainingSeconds <= 1) {
          clearInterval(pollInterval.current);
          return null;
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
    };
  }, [lockout]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const formAltcha = new FormData(event.currentTarget).get("altcha");
    const altcha =
      altchaPayloadRef.current ||
      (typeof formAltcha === "string" ? formAltcha : "");
    if (!altcha) {
      setError("Please complete the security check before signing in.");
      return;
    }

    setBusy(true);
    try {
      const user = await login(email.trim(), password.trim(), altcha);
      let identity = user;
      let hydrated = false;
      try {
        const me = await getMe();
        identity = { ...user, ...me, permissions: me?.permissions ?? {} };
        hydrated = true;
      } catch {
        // Fail closed: never let a locally-held identity stand in for
        // server authorization. Employees get no permissions; the owner
        // role came verbatim from the just-verified login response.
        identity = {
          ...user,
          permissions: {},
          ...(user?.role === "owner" ? {} : { role: "employee" }),
        };
        delete identity.isOwner;
        hydrated = true;
      }
      if (identity?.email) setIdentity(identity, hydrated);
      initSessionTimeout();
      navigate(location.state?.from ?? "/dashboard", { replace: true });
    } catch (submitError) {
      const message = submitError.message ?? "Sign-in failed. Please try again.";
      if (submitError.fields && submitError.fields._lockout) {
        setLockout({
          remainingSeconds: submitError.fields._lockout.remainingSeconds || 0,
          level: submitError.fields._lockout.level || 0,
        });
      }
      setError(message);
      altchaPayloadRef.current = "";
      altchaRef.current?.reset?.();
    } finally {
      setBusy(false);
    }
  }

  function handleResetSuccess(message, resetEmail) {
    if (resetEmail) setEmail(resetEmail);
    toast.success(message ?? "Password updated successfully. Please sign in.");
  }

  function handleEnterDemo() {
    enterDemo();
    navigate("/dashboard", { replace: true });
  }

  const isLocked = Boolean(lockout && lockout.remainingSeconds > 0);
  const lockoutMessage = isLocked
    ? `Too many failed login attempts. Try again in ${lockout.remainingSeconds}s.`
    : null;

  return (
    <main className="login-page">
      <div className="login-shell">
        {/* Left illustration */}
        <div className="login-visual">
          <img
            src={LOGIN_IMAGE}
            alt="A developer working at a desk in a modern office"
            onError={(event) => {
              event.currentTarget.onerror = null;
              event.currentTarget.src = "/login-illustration.svg";
            }}
            draggable="false"
          />
        </div>

        {/* Right login panel */}
        <div className="login-panel">
          <div className="login-content">
            {/* Branding */}
            <div className="login-brand">
              <div className="login-logo" aria-hidden="true">
                <span>SD</span>
              </div>
              <p>The Social Dev CRM</p>
            </div>

            {/* Heading */}
            <h1>Welcome back</h1>
            <p className="login-subtitle">Sign in to your agency workspace</p>

            <form onSubmit={handleSubmit} className="login-form" noValidate>
              {lockoutMessage && (
                <div role="alert" className="login-alert login-lockout">
                  {lockoutMessage}
                </div>
              )}
              {error && !isLocked && (
                <div role="alert" className="login-alert">
                  {error}
                </div>
              )}

              {/* Email */}
              <label className="login-field">
                <Mail size={20} aria-hidden="true" />
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@company.com"
                  className="login-input"
                  disabled={isLocked}
                />
              </label>

              {/* Password */}
              <label className="login-field login-password-field">
                <Lock size={20} aria-hidden="true" />
                <input
                  id="login-password-input"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Password"
                  className="login-input"
                  disabled={isLocked}
                />
                <div className="login-password-actions">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(true)}
                    className="login-forgot"
                    disabled={isLocked}
                  >
                    Forgot password?
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="login-icon-button"
                    title={showPassword ? "Hide password" : "Show password"}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    disabled={isLocked}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </label>

              {/* Self-hosted proof-of-work security check */}
              <div className="login-altcha">
                <altcha-widget
                  ref={altchaRef}
                  challenge="/api/altcha/challenge"
                  name="altcha"
                  type="checkbox"
                  auto="onfocus"
                  theme="light"
                  disabled={isLocked}
                />
              </div>

              {/* Sign in */}
              <button
                type="submit"
                disabled={busy || isLocked}
                className="login-submit"
              >
                {isLocked ? "Locked" : busy ? "Signing in…" : "Sign in"}
              </button>

              {/* OR divider */}
              <div className="login-divider">
                <span />
                <b>OR</b>
                <span />
              </div>

              {/* Demo */}
              <button
                type="button"
                onClick={handleEnterDemo}
                className="login-demo"
                disabled={isLocked}
              >
                Feel the CRM (Demo)
              </button>

              <p className="login-note">
                <strong>Demo Mode:</strong> Explore the CRM with sample data. All changes are stored
                temporarily in your browser and will be lost when you leave. No production data is affected.
              </p>
            </form>
          </div>
        </div>
      </div>

      <ForgotPasswordModal
        open={showForgotModal}
        onClose={() => setShowForgotModal(false)}
        initialEmail={email}
        onSuccess={handleResetSuccess}
      />
    </main>
    );
}
