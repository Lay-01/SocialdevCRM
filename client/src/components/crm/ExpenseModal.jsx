import { useState } from "react";
import { Modal, Button, Input, Select, Textarea, FormField } from "@/components/ui";

export default function ExpenseModal({ isOpen, onClose, onSubmit, projectId }) {
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("general");
  const [description, setDescription] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!amount || Number.isNaN(numAmount) || numAmount <= 0) {
      setError("Please enter a valid expense amount greater than 0.");
      return;
    }
    if (!description.trim()) {
      setError("Expense description is required.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        projectId,
        category,
        description: description.trim(),
        amount: numAmount,
        expenseDate,
        paymentMethod,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || "Failed to record expense.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Project Expense">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? <div className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div> : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Category" required>
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="domain">Domain</option>
              <option value="hosting">Hosting</option>
              <option value="freelancer">Freelancer / Subcontractor</option>
              <option value="software">Software / API Licenses</option>
              <option value="general">General Expense</option>
              <option value="other">Other</option>
            </Select>
          </FormField>

          <FormField label="Expense Amount (₹)" required>
            <Input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 5000"
              className="text-base font-semibold"
            />
          </FormField>
        </div>

        <FormField label="Description" required>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Purchased domain name and VPS hosting"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Expense Date" required>
            <Input
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </FormField>

          <FormField label="Payment Method">
            <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="card">Company Card</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </Select>
          </FormField>
        </div>

        <FormField label="Notes">
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Additional details or vendor receipt notes..."
          />
        </FormField>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Recording..." : "Record Expense"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
