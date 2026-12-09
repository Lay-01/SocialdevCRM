import { useState } from "react";
import { Modal, Button, Input, Select, Textarea, FormField } from "@/components/ui";

export default function PaymentModal({ isOpen, onClose, onSubmit, projectId, defaultAmount = "" }) {
  const [amount, setAmount] = useState(defaultAmount);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [referenceId, setReferenceId] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!amount || Number.isNaN(numAmount) || numAmount <= 0) {
      setError("Please enter a valid payment amount greater than 0.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        projectId,
        amount: numAmount,
        paymentDate,
        paymentMethod,
        referenceId: referenceId.trim(),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || "Failed to record payment.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Payment Transaction">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? <div className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div> : null}

        <FormField label="Payment Amount (₹)" required>
          <Input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 20000"
            className="text-base font-semibold"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Payment Date" required>
            <Input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />
          </FormField>

          <FormField label="Payment Method" required>
            <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
              <option value="bank_transfer">Bank Transfer (NEFT / IMPS / RTGS)</option>
              <option value="cash">Cash</option>
              <option value="card">Card (Credit / Debit)</option>
              <option value="other">Other</option>
            </Select>
          </FormField>
        </div>

        <FormField label="Transaction / Reference ID">
          <Input
            value={referenceId}
            onChange={(e) => setReferenceId(e.target.value)}
            placeholder="e.g. UPI/123456789 or UTR number"
          />
        </FormField>

        <FormField label="Payment Notes">
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. First milestone advance payment"
          />
        </FormField>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Recording..." : "Record Payment"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
