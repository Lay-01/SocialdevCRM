"use client";

import { useState } from "react";
import { Modal, Input, Button } from "@/components/ui";
import { QrCode } from "lucide-react";
import { getUpiId, normalizeAmount } from "@/services/upi";
import { makeUpiQr } from "@/lib/qr";

export default function AmountQrDialog({ open, isOpen, onClose, initialAmount = "", onGenerate }) {
  const show = Boolean(open ?? isOpen ?? false);
  const saved = getUpiId();
  const [amount, setAmount] = useState(initialAmount);
  const [error, setError] = useState(null);
  const [generating, setGenerating] = useState(false);

  async function handleGenerate(event) {
    event.preventDefault();
    setError(null);
    if (!saved) {
      return;
    }
    const normalized = normalizeAmount(amount);
    if (!normalized) {
      setError("Enter a valid positive amount.");
      return;
    }
    setGenerating(true);
    try {
      const result = await makeUpiQr({
        upiId: saved.upiId,
        amount: normalized,
        payeeName: saved.payeeName || undefined,
        note: undefined,
      });
      onGenerate?.({ dataUrl: result.dataUrl, amount: normalized });
    } catch {
      setError("Could not generate QR. Please try again.");
    } finally {
      setGenerating(false);
    }
  }

  if (!show) return null;

  return (
    <Modal isOpen={show} title="Add Amount QR" size="sm">
      <form onSubmit={handleGenerate} className="space-y-4" noValidate>
        {saved ? (
          <>
            <div className="flex items-center gap-2">
              <QrCode size={20} aria-hidden="true" />
              <span className="text-xs text-slate-600">Using saved UPI ID: </span>
              <span className="text-xs font-mono text-slate-900">{saved.upiId}</span>
            </div>
            <Input
              label="Amount (₹)"
              type="text"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="500.00"
            />
            {error ? <p className="text-[11px] text-slate-500">{error}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={generating}>
                {generating ? "Generating…" : "Generate QR"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <QrCode size={20} aria-hidden="true" />
              <p className="text-sm text-slate-600">No UPI ID saved yet</p>
            </div>
            <p className="text-[11px] text-slate-500">
              Save your UPI ID in the Amount QR Maker below, then add an amount QR again.
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                OK
              </Button>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}