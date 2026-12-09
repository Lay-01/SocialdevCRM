import { useState } from "react";
import { Modal, Button, Input, useToast } from "@/components/ui";
import { resetAllData } from "@/services";
import { Trash2 } from "lucide-react";

/**
 * "Reset Data" control with a typed confirmation.
 * The visitor must type CLEARIT (uppercase) before the reset runs.
 * Calls the existing resetAllData service, then `onReset` to refresh the page.
 */
export default function ResetDataButton({ onReset, size = "sm" }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const confirmed = text.trim() === "CLEARIT";

  function close() {
    if (busy) return;
    setOpen(false);
    setText("");
  }

  async function handleReset() {
    if (!confirmed) return;
    setBusy(true);
    try {
      await resetAllData();
      toast.success("All CRM data has been reset.");
      setOpen(false);
      setText("");
      if (typeof onReset === "function") onReset();
    } catch (error) {
      toast.error(error?.message ?? "Failed to reset data.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button type="button" variant="danger" size={size} onClick={() => setOpen(true)}>
        <Trash2 size={14} /> Reset Data
      </Button>

      <Modal isOpen={open} onClose={close} title="Reset all CRM data" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            This permanently deletes <strong>all</strong> leads, projects, clients, follow-ups,
            payments and expenses. This cannot be undone.
          </p>
          <p className="text-sm text-slate-600">
            Type <strong className="font-mono text-rose-600">CLEARIT</strong> to confirm.
          </p>
          <Input
            label="Confirmation"
            placeholder="Type CLEARIT"
            value={text}
            onChange={(event) => setText(event.target.value)}
            autoComplete="off"
          />
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button type="button" variant="danger" onClick={handleReset} disabled={!confirmed || busy}>
              {busy ? "Resetting…" : "Reset everything"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}