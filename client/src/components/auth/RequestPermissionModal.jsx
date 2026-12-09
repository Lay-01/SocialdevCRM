"use client";

import { useState } from "react";
import { Mail, User, ShieldAlert } from "lucide-react";
import { Modal } from "@/components/ui";
import Button from "@/components/ui/Button";

export default function RequestPermissionModal({
  open,
  onClose,
  moduleLabel,
  moduleKey,
}) {
  const [message, setMessage] = useState("");

  async function handleRequest(event) {
    event.preventDefault();
    if (!message.trim()) return;

    try {
      const res = await fetch("/api/team/request-permission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          module: moduleKey,
          message,
        }),
      });

      if (res.ok) {
        onClose();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err?.error?.message || "Failed to send permission request.");
      }
    } catch {
      alert("Failed to send permission request. Please try again.");
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Request Access"
      size="sm"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 text-slate-500 text-sm">
          <ShieldAlert size={18} aria-hidden="true" />
          <span>
            You don&apos;t have access to <strong>{moduleLabel}</strong>. Send a request to the workspace owner to get access.
          </span>
        </div>

        <form onSubmit={handleRequest} className="space-y-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Your message to the owner
            </label>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={4}
              className="w-full rounded-lg border border-slate-200 bg-elevated px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-inset focus:ring-brand-600 placeholder:text-slate-400"
              placeholder="Explain why you need access to this section..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!message.trim()}>
              <Mail size={14} aria-hidden="true" />
              Request Access
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
