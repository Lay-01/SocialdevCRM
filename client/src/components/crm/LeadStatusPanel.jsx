import { useState } from "react";
import {
  Card,
  CardHeader,
  Badge,
  Button,
  Select,
  Textarea,
  Modal,
} from "@/components/ui";
import { LEAD_STATUSES, LOST_REASONS } from "@/lib/constants";

/**
 * Pipeline controls for one lead: status select with business rules
 * (Lost opens a reason dialog; Won conversion happens in the service layer).
 */
export default function LeadStatusPanel({ lead, busy, onStatusChange }) {
  const [lostModalOpen, setLostModalOpen] = useState(false);
  const [lostReason, setLostReason] = useState("");
  const [lostNotes, setLostNotes] = useState("");

  function handleSelectChange(status) {
    if (status === "lost") {
      setLostModalOpen(true);
      return;
    }
    onStatusChange(status);
  }

  function confirmLost() {
    if (!lostReason) return;
    onStatusChange("lost", { lostReason, lostNotes });
    setLostModalOpen(false);
  }

  return (
    <Card>
      <CardHeader
        title="Pipeline"
        description="Move this lead through your sales process."
      />
      <div className="space-y-4 p-5">
        <Select
          label="Change status"
          value={lead.status}
          disabled={busy}
          onChange={(event) => handleSelectChange(event.target.value)}
          options={LEAD_STATUSES}
        />

        {lead.status === "lost" && lead.lostReason ? (
          <div className="rounded-lg bg-rose-500/10 p-3 text-xs text-rose-300 ring-1 ring-inset ring-rose-500/30">
            <Badge color="rose">Lost reason</Badge>
            <p className="mt-1.5 font-medium">
              {LOST_REASONS.find((reason) => reason.value === lead.lostReason)?.label ??
                lead.lostReason}
            </p>
            {lead.lostNotes ? (
              <p className="mt-1 leading-relaxed text-rose-600">{lead.lostNotes}</p>
            ) : null}
          </div>
        ) : null}

        {lead.nextFollowUpAt ? (
          <p className="text-xs text-slate-500">
            Next follow-up:{" "}
            <span className="font-medium text-slate-700">
              {new Date(lead.nextFollowUpAt).toLocaleString()}
            </span>
          </p>
        ) : null}

        {/* Lost-reason dialog — required by business rules before losing */}
        <Modal
          open={lostModalOpen}
          onClose={() => setLostModalOpen(false)}
          title="Why was this deal lost?"
        >
          <div className="space-y-4">
            <Select
              label="Lost reason"
              required
              value={lostReason}
              onChange={(event) => setLostReason(event.target.value)}
              placeholder="Select a reason…"
              options={LOST_REASONS}
            />
            <Textarea
              label="Notes"
              hint="Optional context — what could be done differently next time?"
              value={lostNotes}
              onChange={(event) => setLostNotes(event.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setLostModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={!lostReason || busy}
                onClick={confirmLost}
              >
                {busy ? "Saving…" : "Mark as lost"}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </Card>
  );
}
