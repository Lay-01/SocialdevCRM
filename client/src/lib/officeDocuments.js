/**
 * Document import/export helpers for the Documents module.
 * - DOCX export via `docx`
 * - DOCX import via `mammoth` (Word → editable HTML)
 * - PDF export via `html2pdf.js`
 * All processing happens locally in the browser.
 */
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  ExternalHyperlink,
} from "docx";
import mammoth from "mammoth";

/* ----------------------------- DOCX export ------------------------------ */

const HEADING_MAP = {
  h1: HeadingLevel.HEADING_1,
  h2: HeadingLevel.HEADING_2,
  h3: HeadingLevel.HEADING_3,
  h4: HeadingLevel.HEADING_4,
  h5: HeadingLevel.HEADING_5,
  h6: HeadingLevel.HEADING_6,
};

const ALIGN_MAP = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
  justify: AlignmentType.JUSTIFIED,
};

/** Convert an array of inline Tiptap nodes into docx TextRun / ExternalHyperlink. */
function buildInline(nodes = []) {
  const out = [];
  for (const node of nodes) {
    if (node.type === "text") {
      const marks = node.marks || [];
      const has = (m) => marks.some((mark) => mark.type === m);
      const link = marks.find((mark) => mark.type === "link");
      const run = new TextRun({
        text: node.text || "",
        bold: has("bold") || undefined,
        italics: has("italic") || undefined,
        strike: has("strike") || undefined,
        ...(has("code") ? { font: "Courier New" } : {}),
      });
      if (link?.attrs?.href) {
        out.push(new ExternalHyperlink({ link: link.attrs.href, children: [run] }));
      } else {
        out.push(run);
      }
    } else if (node.type === "hardBreak") {
      out.push(new TextRun({ break: 1 }));
    } else if (node.content) {
      out.push(...buildInline(node.content));
    }
  }
  return out;
}

/** Convert a Tiptap document JSON node into a docx Paragraph. */
function buildParagraph(node) {
  const children = buildInline(node.content);
  const text = (node.content || [])
    .filter((n) => n.type === "text")
    .map((n) => n.text)
    .join("");

  if (HEADING_MAP[node.type]) {
    return new Paragraph({ heading: HEADING_MAP[node.type], children });
  }

  const bullet = node.type === "bulletList" || node.type === "listItem";
  const alignment = node.attrs?.textAlign
    ? ALIGN_MAP[node.attrs.textAlign]
    : undefined;

  if (bullet) {
    return new Paragraph({ text, children, bullet: { level: 0 } });
  }

  return new Paragraph({ children, alignment });
}

/** Recursively flatten Tiptap nodes into an ordered list of paragraphs. */
function flatten(nodes = [], acc = []) {
  for (const node of nodes) {
    if (node.type === "bulletList" || node.type === "orderedList") {
      for (const item of node.content || []) {
        acc.push({ type: "listItem", content: item.content });
        if (item.content?.some((c) => c.type === "bulletList" || c.type === "orderedList")) {
          flatten(item.content.filter((c) => c.type === "bulletList" || c.type === "orderedList"), acc);
        }
      }
    } else if (node.type === "paragraph" || HEADING_MAP[node.type]) {
      acc.push(node);
    } else if (node.type === "blockquote") {
      flatten(node.content, acc);
    } else if (node.type === "codeBlock") {
      const text = (node.content || []).map((n) => n.text || "").join("\n");
      acc.push({ type: "paragraph", content: [{ type: "text", text }] });
    } else if (node.type === "horizontalRule") {
      acc.push({ type: "paragraph", content: [] });
    } else if (node.content) {
      flatten(node.content, acc);
    }
  }
  return acc;
}

/** Build a DOCX Blob from Tiptap JSON (used for download and Drive upload). */
export async function buildDocxBlob(tiptapJson, title = "Document") {
  const flat = flatten(tiptapJson?.content || []);
  const paragraphs = flat.map((n) => buildParagraph(n));

  const doc = new Document({
    creator: "The Social Dev CRM",
    title,
    sections: [{ children: paragraphs.length ? paragraphs : [new Paragraph("")] }],
  });

  return Packer.toBlob(doc);
}

/** Build and download a DOCX file from Tiptap JSON. */
export async function exportDocx(tiptapJson, title = "Document") {
  const blob = await buildDocxBlob(tiptapJson, title);
  downloadBlob(blob, `${safeName(title)}.docx`);
}

/* ------------------------------ PDF export ------------------------------ */

/** Download an HTML string as PDF via html2pdf.js. */
export async function exportPdf(html, title = "Document") {
  const holder = document.createElement("div");
  holder.innerHTML = html;
  holder.style.position = "fixed";
  holder.style.left = "-9999px";
  holder.style.width = "794px";
  holder.style.padding = "40px";
  holder.style.background = "#ffffff";
  holder.style.color = "#0f172a";
  document.body.appendChild(holder);

  const html2pdf = (await import("html2pdf.js")).default;
  await html2pdf()
    .set({
      margin: 10,
      filename: `${safeName(title)}.pdf`,
      image: { type: "jpeg", quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"] },
    })
    .from(holder)
    .save();

  document.body.removeChild(holder);
}

/* ----------------------------- DOCX import ------------------------------ */

/** Convert an uploaded DOCX file into editable HTML. */
export async function importDocx(file) {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  return {
    html: result.value || "",
    warnings: result.messages || [],
  };
}

/* -------------------------------- Helpers ------------------------------- */

function safeName(name) {
  return (name || "document").replace(/[^\w\d\- ]+/g, "").trim() || "document";
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}