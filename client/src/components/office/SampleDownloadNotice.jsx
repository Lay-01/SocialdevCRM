import { useEffect, useState } from "react";
import { Info, Download } from "lucide-react";
import { Modal, Button } from "@/components/ui";

/**
 * Sheets & Docs are sample, browser-local features: Save downloads the
 * file to the user's device instead of storing it in the CRM cloud
 * (no Google Drive/Docs API connected yet). These helpers render the
 * warning banner and the one-time download confirmation.
 */
const DOWNLOAD_ACK_KEY = "tsd_office_download_ack:v1";

export function hasDownloadAck() {
  try {
    return localStorage.getItem(DOWNLOAD_ACK_KEY) === "1";
  } catch {
    return false;
  }
}

export function rememberDownloadAck() {
  try {
    localStorage.setItem(DOWNLOAD_ACK_KEY, "1");
  } catch {
    // storage unavailable — the dialog will simply reappear next session
  }
}

export function SampleFeatureBanner() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
      <Info size={14} className="mt-px shrink-0" />
      <p>
        <span className="font-semibold">Sample feature:</span> Sheets &amp; Docs run in your
        browser only. Save downloads the file to your device — nothing is stored in the CRM
        cloud. Cloud save via Google Drive/Docs API is not connected yet.
      </p>
    </div>
  );
}

export function DownloadConfirmDialog({ open, onClose, onConfirm }) {
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    if (open) setRemember(false);
  }, [open]);

  function handleConfirm() {
    if (remember) rememberDownloadAck();
    onConfirm?.();
    onClose?.();
  }

  return (
    <Modal open={open} onClose={onClose} title="Download instead of cloud save" size="sm">
      <p className="text-sm leading-relaxed text-slate-600">
        This file will be downloaded to your device. It won&apos;t be saved in the CRM cloud —
        download again any time you want an updated copy.
      </p>
      <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
          className="h-4 w-4 rounded accent-amber-600"
        />
        Don&apos;t show this again
      </label>
      <footer className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleConfirm}>
          <Download size={14} /> Download
        </Button>
      </footer>
    </Modal>
  );
}
