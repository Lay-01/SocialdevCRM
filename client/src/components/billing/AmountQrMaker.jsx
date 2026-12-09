"use client";

import { useState } from "react";
import {
  Card,
  CardHeader,
  CardBody,
  Button,
  Input,
  EmptyState,
  useToast,
} from "@/components/ui";
import { QrCode, Copy, Download, RotateCcw, Trash2 } from "lucide-react";
import {
  getUpiId,
  saveUpiId,
  clearUpiId,
  isUpiIdValid,
  normalizeAmount,
} from "@/services/upi";
import { makeUpiQr, downloadDataUrl, copyText } from "@/lib/qr";

export default function AmountQrMaker() {
  const toast = useToast();
  const saved = getUpiId();

  const [upiInput, setUpiInput] = useState(saved ? saved.upiId : "");
  const [payeeName, setPayeeName] = useState(saved ? (saved.payeeName || "") : "");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [qr, setQr] = useState(null);
  const [upiError, setUpiError] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  function handleSaveUpi(event) {
    event.preventDefault();
    setUpiError(null);
    if (!isUpiIdValid(upiInput)) {
      setUpiError("Enter a valid UPI ID (for example username@okaxis).");
      return;
    }
    setSaving(true);
    try {
      saveUpiId({ upiId: upiInput, payeeName: payeeName.trim() || undefined });
      toast.success("UPI ID saved");
    } catch {
      setUpiError("Could not save UPI ID. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerate() {
    setError(null);
    if (!saved) {
      setError("Save a UPI ID before generating a QR.");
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
        payeeName: payeeName.trim() || undefined,
        note: note.trim() || undefined,
      });
      setQr({ uri: result.uri, dataUrl: result.dataUrl, amount: normalized });
    } catch {
      setError("Could not generate QR. Please try again.");
    } finally {
      setGenerating(false);
    }
  }

  function handleDownload() {
    if (!qr) return;
    downloadDataUrl("upi-qr.png", qr.dataUrl);
    toast.success("QR downloaded");
  }

  function handleCopyUpi() {
    if (!saved) return;
    copyText(saved.upiId);
    toast.success("UPI ID copied");
  }

  function handleDeleteUpi() {
    clearUpiId();
    setUpiInput("");
    setPayeeName("");
    setAmount("");
    setNote("");
    setQr(null);
    setUpiError(null);
    setError(null);
    toast.success("UPI ID deleted");
  }

  return (
    <Card>
      <CardHeader
        title="Amount QR Maker"
        description="Save your UPI ID once, then generate scannable UPI payment QR codes for any amount in INR."
      />
      <CardBody className="space-y-5">
        {/* UPI ID setup */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">UPI ID</p>
          <div className="space-y-1">
            <Input
              label="UPI ID"
              value={upiInput}
              onChange={(event) => setUpiInput(event.target.value)}
              placeholder="username@okaxis"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleSaveUpi}
              disabled={saving || !isUpiIdValid(upiInput)}
            >
              {saving ? "Saving…" : "Save UPI ID"}
            </Button>
          </div>
          {upiError ? <p className="text-[11px] text-slate-500">{upiError}</p> : null}
          {saved ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500">Saved UPI ID:</span>{" "}
                <span className="text-xs font-mono text-slate-900">{saved.upiId}</span>
              </div>
              <Button type="button" size="sm" variant="ghost" onClick={handleDeleteUpi}>
                <Trash2 size={13} /> Delete UPI ID
              </Button>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              Save your UPI ID above to start generating payment QR codes.
            </p>
          )}
        </div>

        {/* Amount + QR generation */}
        {saved ? (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Amount</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <Input
                label="Amount (₹)"
                type="text"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="500.00"
              />
              <Input
                label="Payee name (optional)"
                value={payeeName}
                onChange={(event) => setPayeeName(event.target.value)}
                placeholder="Business name"
              />
              <Input
                label="Note (optional)"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Transaction note"
              />
              <Button
                type="button"
                size="md"
                variant="primary"
                onClick={handleGenerate}
                disabled={generating || !normalizeAmount(amount)}
              >
                {generating ? "Generating…" : "Generate QR"}
              </Button>
            </div>
            {error ? <p className="text-[11px] text-slate-500">{error}</p> : null}
          </div>
        ) : null}

        {/* Generated QR */}
        {qr ? (
          <div className="space-y-3">
            <div className="flex flex-col items-center justify-center gap-3">
              <div className="rounded-lg bg-white p-1 ring-1 ring-slate-200/60">
                <img
                  src={qr.dataUrl}
                  alt="UPI payment QR"
                  className="block h-52 w-52 rounded-md"
                />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold tabular-nums text-slate-900">{qr.amount}</p>
                <p className="text-xs text-slate-500 break-all">{saved.upiId}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={handleDownload}>
                <Download size={13} /> Download QR
              </Button>
              <Button size="sm" variant="secondary" onClick={handleGenerate}>
                <RotateCcw size={13} /> Regenerate QR
              </Button>
              <Button size="sm" variant="ghost" onClick={handleCopyUpi}>
                <Copy size={13} /> Copy UPI ID
              </Button>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={QrCode}
            title="No QR generated yet"
            description="Enter an amount above to generate a scannable UPI payment QR."
          />
        )}

        <p className="text-[11px] text-slate-400">
          Generating a QR does not confirm a payment. The UPI ID format is validated locally; this
          does not verify that the ID is active or belongs to you. Confirm payments independently.
        </p>
      </CardBody>
    </Card>
  );
}