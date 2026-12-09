import QRCode from "qrcode";
import { buildUpiUri } from "@/services/upi";

/** Generates a UPI payment QR code (PNG data URL) for the given parameters. */
export async function makeUpiQr({ upiId, amount, payeeName, note }) {
  const uri = buildUpiUri({ upiId, amount, payeeName, note });
  const dataUrl = await QRCode.toDataURL(uri, {
    width: 512,
    margin: 1,
    errorCorrectionLevel: "M",
  });
  return { uri, dataUrl };
}

export function downloadDataUrl(filename, dataUrl) {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(String(text ?? ""));
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = String(text ?? "");
  textarea.setAttribute("readonly", "");
  textarea.style.position = "absolute";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}