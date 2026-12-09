import { computeBillTotals } from "@/services/bills";
import { formatCurrency } from "./utils";

/**
 * Premium bill export engine — renders an elegant monochrome invoice to PDF
 * (jsPDF), Word (.doc via HTML) and shares the PDF via the Web Share API.
 * Pure grayscale: near-black surfaces, white text, thin gray rules.
 */

const DEFAULT_BRAND = "THE SOCIAL DEV";
const TAGLINE = "CRM WORKSPACE";

/** PDF/Word-safe money: jsPDF built-in fonts can't render ₹, so use "Rs." */
const money = (value) => formatCurrency(value).replace(/₹/g, "Rs.");

const brandOf = (bill) => bill?.orgName?.trim() || DEFAULT_BRAND;

function safeName(bill) {
  const number = (bill?.number || "bill").replace(/[^\w-]+/g, "-");
  return `bill-${number}`;
}

function triggerDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function paymentLines(bill) {
  if (bill.paymentMode === "bank") {
    const b = bill.bank || {};
    return [
      ["Payment mode", "Bank Transfer"],
      ["Account name", b.accountName || "—"],
      ["Account number", b.accountNumber || "—"],
      ["IFSC", b.ifsc || "—"],
      ["Bank", b.bankName || "—"],
    ];
  }
  return [
    ["Payment mode", "UPI"],
    ["UPI ID", bill.upiId || "—"],
  ];
}

function imageFormat(dataUrl) {
  return String(dataUrl).startsWith("data:image/jpeg") ? "JPEG" : "PNG";
}

/* ------------------------------- PDF ---------------------------------- */

async function createPdf(bill) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 16;
  const contentW = W - M * 2;
  const totals = computeBillTotals(bill);
  const brand = brandOf(bill);

  /* Brand badge: custom logo if provided, else the monogram */
  const badge = 15;
  if (bill.orgLogo) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(M, M, badge, badge, 3, 3, "F");
    doc.setDrawColor(225, 225, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(M, M, badge, badge, 3, 3, "S");
    try {
      doc.addImage(bill.orgLogo, imageFormat(bill.orgLogo), M + 1.5, M + 1.5, badge - 3, badge - 3);
    } catch {
      /* ignore malformed logo */
    }
  } else {
    doc.setFillColor(10, 10, 10);
    doc.roundedRect(M, M, badge, badge, 3, 3, "F");
    const cx = M + badge / 2;
    const cy = M + badge / 2;
    const r = badge * 0.28;
    doc.setLineWidth(0.5);
    doc.setDrawColor(255, 255, 255);
    doc.line(cx, cy - r, cx + r, cy);
    doc.line(cx + r, cy, cx, cy + r);
    doc.line(cx, cy + r, cx - r, cy);
    doc.line(cx - r, cy, cx, cy - r);
    doc.setDrawColor(150, 150, 150);
    doc.line(cx, cy - r, cx, cy + r);
    doc.line(cx - r, cy, cx + r, cy);
  }

  /* Wordmark */
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(10, 10, 10);
  doc.text(brand, M + badge + 5, M + 6.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);
  doc.setCharSpace(1.4);
  doc.text(TAGLINE, M + badge + 5, M + 11.5);
  doc.setCharSpace(0);

  /* INVOICE + number */
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(10, 10, 10);
  doc.text("INVOICE", W - M, M + 8, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  doc.text(bill.number || "—", W - M, M + 14, { align: "right" });

  /* Header rule */
  const ruleY = M + badge + 6;
  doc.setDrawColor(10, 10, 10);
  doc.setLineWidth(0.6);
  doc.line(M, ruleY, W - M, ruleY);

  /* Meta */
  let y = ruleY + 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(140, 140, 140);
  doc.setCharSpace(1.2);
  doc.text("BILL TO", M, y);
  doc.text("DATE", W - M, y, { align: "right" });
  doc.setCharSpace(0);
  y += 5.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(10, 10, 10);
  doc.text(bill.clientName || "Customer", M, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text(bill.date || "—", W - M, y, { align: "right" });
  y += 5;
  const contact = [bill.clientPhone, bill.clientEmail].filter(Boolean).join("  ·  ");
  if (contact) {
    doc.setFontSize(8.5);
    doc.setTextColor(120, 120, 120);
    doc.text(contact, M, y);
    y += 5;
  }

  /* Items table */
  autoTable(doc, {
    startY: y + 6,
    head: [["DESCRIPTION", "AMOUNT"]],
    body: (bill.items || []).map((item) => [item.service || "—", money(item.cost)]),
    theme: "plain",
    styles: {
      fontSize: 9.5,
      cellPadding: { top: 3.2, bottom: 3.2, left: 2, right: 2 },
      textColor: [20, 20, 20],
    },
    headStyles: {
      fillColor: [10, 10, 10],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "left",
    },
    alternateRowStyles: { fillColor: [250, 250, 250] },
    columnStyles: { 1: { halign: "right" } },
    margin: { left: M, right: M },
  });

  let ty = doc.lastAutoTable.finalY + 10;

  /* Totals */
  const labelX = W - M - 72;
  const rows = [
    ["Subtotal", money(totals.subtotal)],
    [`Tax (${totals.taxPercent}%)`, money(totals.taxAmount)],
    ["Extra charges", money(totals.extraCharges)],
  ];
  doc.setFontSize(9.5);
  for (const [label, value] of rows) {
    doc.setTextColor(120, 120, 120);
    doc.text(label, labelX, ty);
    doc.setTextColor(20, 20, 20);
    doc.text(value, W - M, ty, { align: "right" });
    ty += 6.5;
  }

  /* TOTAL band */
  const bandH = 12;
  doc.setFillColor(10, 10, 10);
  doc.roundedRect(labelX - 4, ty - 2.5, W - M - (labelX - 4), bandH, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("TOTAL", labelX, ty + 5);
  doc.setFontSize(13);
  doc.text(money(totals.total), W - M - 3.5, ty + 5, { align: "right" });
  ty += bandH + 12;

  /* Payment panel */
  const panelH = 40;
  if (ty + panelH > H - 28) {
    doc.addPage();
    ty = 20;
  }
  doc.setFillColor(246, 246, 246);
  doc.roundedRect(M, ty, contentW, panelH, 2.5, 2.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(140, 140, 140);
  doc.setCharSpace(1.2);
  doc.text("PAYMENT DETAILS", M + 5, ty + 7);
  doc.setCharSpace(0);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  let py = ty + 13.5;
  for (const [label, value] of paymentLines(bill)) {
    doc.setTextColor(130, 130, 130);
    doc.text(label, M + 5, py);
    doc.setTextColor(20, 20, 20);
    doc.text(value, M + 46, py);
    py += 5.6;
  }
  if (bill.paymentMode === "upi" && bill.upiQr) {
    try {
      const qs = 24;
      const qx = W - M - qs - 6;
      const qy = ty + (panelH - qs) / 2 - 2;
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(qx - 2.5, qy - 2.5, qs + 5, qs + 5, 2, 2, "F");
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.3);
      doc.roundedRect(qx - 2.5, qy - 2.5, qs + 5, qs + 5, 2, 2, "S");
      doc.addImage(bill.upiQr, imageFormat(bill.upiQr), qx, qy, qs, qs);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(130, 130, 130);
      doc.text("Scan to pay", qx + qs / 2, qy + qs + 5.5, { align: "center" });
    } catch {
      /* ignore malformed QR */
    }
  }
  ty += panelH + 12;

  /* Notes */
  if (bill.notes) {
    if (ty + 20 > H - 28) {
      doc.addPage();
      ty = 20;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(140, 140, 140);
    doc.setCharSpace(1.2);
    doc.text("NOTES", M, ty);
    doc.setCharSpace(0);
    ty += 5.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    const lines = doc.splitTextToSize(bill.notes, contentW);
    doc.text(lines, M, ty);
  }

  /* Footer */
  doc.setDrawColor(225, 225, 225);
  doc.setLineWidth(0.3);
  doc.line(M, H - 16, W - M, H - 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.text("Thank you for your business.", M, H - 10);
  doc.setFontSize(7.5);
  doc.setCharSpace(1.2);
  doc.text(brand, W - M, H - 10, { align: "right" });
  doc.setCharSpace(0);

  return doc;
}

/* ------------------------------- Word --------------------------------- */

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildWordHtml(bill) {
  const totals = computeBillTotals(bill);
  const brand = escapeHtml(brandOf(bill));
  const itemRows = (bill.items || [])
    .map(
      (item, index) =>
        `<tr style="background:${index % 2 ? "#fafafa" : "#ffffff"};">
          <td style="padding:9px 10px;border-bottom:1px solid #eee;font-size:13px;">${escapeHtml(
            item.service
          )}</td>
          <td style="padding:9px 10px;border-bottom:1px solid #eee;text-align:right;font-size:13px;">${escapeHtml(
            money(item.cost)
          )}</td>
        </tr>`
    )
    .join("");
  const payRows = paymentLines(bill)
    .map(
      ([label, value]) =>
        `<tr><td style="padding:2px 14px 2px 0;color:#888;font-size:12px;width:120px;">${escapeHtml(
          label
        )}</td><td style="padding:2px 0;font-size:12px;">${escapeHtml(value)}</td></tr>`
    )
    .join("");
  const logo = bill.orgLogo
    ? `<img src="${bill.orgLogo}" width="44" height="44" style="border:1px solid #e5e5e5;border-radius:10px;padding:2px;background:#fff;" />`
    : `<span style="color:#fff;font-size:22px;line-height:44px;">&#9670;</span>`;
  const qr =
    bill.paymentMode === "upi" && bill.upiQr
      ? `<div style="text-align:center;margin-top:6px;"><img src="${bill.upiQr}" width="120" style="border:1px solid #e5e5e5;border-radius:8px;padding:4px;background:#fff;" /><div style="font-size:10px;color:#999;margin-top:4px;">Scan to pay</div></div>`
      : "";

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /></head>
<body style="font-family:Georgia,'Times New Roman',serif;color:#111;margin:0;padding:0;background:#fff;">
<div style="max-width:720px;margin:0 auto;padding:36px 40px;">

  <!-- Header -->
  <table width="100%" style="border-collapse:collapse;">
    <tr>
      <td style="vertical-align:middle;">
        <table style="border-collapse:collapse;"><tr>
          <td style="width:44px;height:44px;background:#0a0a0a;border-radius:10px;text-align:center;vertical-align:middle;">${logo}</td>
          <td style="padding-left:12px;vertical-align:middle;">
            <div style="font-family:Arial,Helvetica,sans-serif;font-size:17px;font-weight:bold;letter-spacing:0.5px;">${brand}</div>
            <div style="font-family:Arial,Helvetica,sans-serif;font-size:9px;color:#999;letter-spacing:2px;">${TAGLINE}</div>
          </td>
        </tr></table>
      </td>
      <td style="text-align:right;vertical-align:middle;">
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:26px;font-weight:bold;letter-spacing:1px;">INVOICE</div>
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#999;">${escapeHtml(
          bill.number || "—"
        )}</div>
      </td>
    </tr>
  </table>

  <hr style="border:none;border-top:1.5px solid #0a0a0a;margin:18px 0 20px;" />

  <!-- Meta -->
  <table width="100%" style="border-collapse:collapse;margin-bottom:26px;">
    <tr>
      <td style="vertical-align:top;">
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:8px;letter-spacing:2px;color:#aaa;">BILL TO</div>
        <div style="font-size:15px;font-weight:bold;margin-top:4px;">${escapeHtml(
          bill.clientName || "Customer"
        )}</div>
        ${
          bill.clientPhone || bill.clientEmail
            ? `<div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#888;margin-top:2px;">${escapeHtml(
                [bill.clientPhone, bill.clientEmail].filter(Boolean).join("  ·  ")
              )}</div>`
            : ""
        }
      </td>
      <td style="text-align:right;vertical-align:top;">
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:8px;letter-spacing:2px;color:#aaa;">DATE</div>
        <div style="font-size:13px;margin-top:4px;">${escapeHtml(bill.date || "—")}</div>
      </td>
    </tr>
  </table>

  <!-- Items -->
  <table width="100%" style="border-collapse:collapse;margin-bottom:26px;">
    <thead>
      <tr style="background:#0a0a0a;">
        <th style="padding:9px 10px;text-align:left;font-family:Arial,Helvetica,sans-serif;font-size:9px;letter-spacing:1.5px;color:#fff;">DESCRIPTION</th>
        <th style="padding:9px 10px;text-align:right;font-family:Arial,Helvetica,sans-serif;font-size:9px;letter-spacing:1.5px;color:#fff;">AMOUNT</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>

  <!-- Totals -->
  <table width="55%" align="right" style="border-collapse:collapse;margin-bottom:30px;">
    <tr><td style="padding:4px 10px;color:#888;font-size:12px;">Subtotal</td><td style="padding:4px 0;text-align:right;font-size:12px;">${escapeHtml(
      money(totals.subtotal)
    )}</td></tr>
    <tr><td style="padding:4px 10px;color:#888;font-size:12px;">Tax (${totals.taxPercent}%)</td><td style="padding:4px 0;text-align:right;font-size:12px;">${escapeHtml(
    money(totals.taxAmount)
  )}</td></tr>
    <tr><td style="padding:4px 10px;color:#888;font-size:12px;">Extra charges</td><td style="padding:4px 0;text-align:right;font-size:12px;">${escapeHtml(
    money(totals.extraCharges)
  )}</td></tr>
    <tr>
      <td style="padding:12px 10px;background:#0a0a0a;color:#fff;font-weight:bold;font-size:14px;border-radius:8px 0 0 8px;">TOTAL</td>
      <td style="padding:12px 12px;background:#0a0a0a;color:#fff;font-weight:bold;font-size:14px;text-align:right;border-radius:0 8px 8px 0;">${escapeHtml(
        money(totals.total)
      )}</td>
    </tr>
  </table>

  <!-- Payment -->
  <table width="100%" style="border-collapse:collapse;background:#f6f6f6;border-radius:10px;margin-bottom:24px;">
    <tr>
      <td style="padding:18px 20px;vertical-align:top;">
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:8px;letter-spacing:2px;color:#aaa;margin-bottom:8px;">PAYMENT DETAILS</div>
        <table style="border-collapse:collapse;">${payRows}</table>
      </td>
      <td style="padding:18px 20px;vertical-align:middle;width:150px;">${qr}</td>
    </tr>
  </table>

  ${
    bill.notes
      ? `<div style="font-family:Arial,Helvetica,sans-serif;font-size:8px;letter-spacing:2px;color:#aaa;margin-bottom:4px;">NOTES</div>
         <p style="font-size:12px;color:#666;margin:0 0 20px;">${escapeHtml(bill.notes)}</p>`
      : ""
  }

  <!-- Footer -->
  <hr style="border:none;border-top:1px solid #eee;margin-top:8px;" />
  <table width="100%" style="border-collapse:collapse;margin-top:10px;">
    <tr>
      <td style="font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#aaa;">Thank you for your business.</td>
      <td style="text-align:right;font-family:Arial,Helvetica,sans-serif;font-size:9px;letter-spacing:2px;color:#ccc;">${brand}</td>
    </tr>
  </table>

</div>
</body></html>`;
}

/* ----------------------------- Public API ----------------------------- */

export async function downloadBillPdf(bill) {
  const doc = await createPdf(bill);
  doc.save(`${safeName(bill)}.pdf`);
}

export function downloadBillWord(bill) {
  triggerDownload(`${safeName(bill)}.doc`, buildWordHtml(bill), "application/msword");
}

export async function shareBillPdf(bill) {
  const doc = await createPdf(bill);
  const blob = doc.output("blob");
  const file = new File([blob], `${safeName(bill)}.pdf`, { type: "application/pdf" });

  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({
        files: [file],
        title: `Invoice ${bill.number}`,
        text: `Invoice ${bill.number} — ${money(computeBillTotals(bill).total)}`,
      });
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
    }
  }

  // Fallback: download the PDF so the user can share it manually.
  doc.save(`${safeName(bill)}.pdf`);
  return "downloaded";
}