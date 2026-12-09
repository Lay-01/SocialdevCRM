import { useState, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { forgotPassword, resetPassword } from "@/services";

export default function ForgotPasswordModal({ open, onClose, initialEmail = "", onSuccess }) {
  const [step, setStep] = useState(1); // 1 = request verification code, 2 = verify code & reset password
  const [email, setEmail] = useState(initialEmail);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(1);
      setEmail(initialEmail);
      setResetToken("");
      setNewPassword("");
      setConfirmPassword("");
      setError(null);
      setInfo(null);
      setBusy(false);
    }
  }, [open, initialEmail]);

  async function handleRequestToken(e) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.trim()) {
      setError("Please enter your account email address.");
      return;
    }

    setBusy(true);

    try {
      const res = await forgotPassword(email.trim());
      setInfo(res.message || `A 6-digit verification code was sent to ${email.trim()}. Check your email inbox.`);
      setStep(2);
    } catch (err) {
      setError(err.message ?? "Failed to send password reset code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError(null);

    if (!resetToken.trim()) {
      setError("Please enter the 6-digit verification code sent to your email.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword)) {
      setError("Password must contain uppercase, lowercase, number, and special character.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      const res = await resetPassword(email.trim(), resetToken.trim(), newPassword);
      onSuccess?.(res.message, email.trim(), newPassword);
      onClose();
    } catch (err) {
      setError(err.message ?? "Invalid or expired verification code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={step === 1 ? "Forgot Password" : "Verify Email & Reset Password"}>
      {step === 1 ? (
        <form onSubmit={handleRequestToken} className="space-y-4" noValidate>
          <p className="text-xs text-slate-500">
            Enter your account email address. We will dispatch a single-use 6-digit verification code to reset your password securely.
          </p>

          {error && (
            <div className="rounded-lg bg-rose-500/10 p-3 text-xs text-rose-300 font-medium">
              {error}
            </div>
          )}

          <Input
            label="Account Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="the.social.dev12@gmail.com"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Sending Code…" : "Send Verification Code"}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
          {info && (
            <div className="rounded-lg bg-emerald-500/10 p-3 text-xs text-emerald-300 font-medium">
              {info}
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-rose-500/10 p-3 text-xs text-rose-300 font-medium">
              {error}
            </div>
          )}

          <Input
            label="6-Digit Verification Code"
            type="text"
            required
            value={resetToken}
            onChange={(e) => setResetToken(e.target.value)}
            placeholder="Enter 6-digit code"
            className="uppercase tracking-widest font-mono text-center font-bold"
            maxLength={6}
          />

          <Input
            label="New Password"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Min 8 chars (A-z, 0-9, @#$)"
          />

          <Input
            label="Confirm New Password"
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
          />

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs text-brand-600 hover:underline"
              disabled={busy}
            >
              ← Change Email
            </button>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Resetting…" : "Reset Password"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
