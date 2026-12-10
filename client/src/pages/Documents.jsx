"use client";

import { useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableRow, TableCell, TableHeader } from "@tiptap/extension-table";
import {
  Bold,
  Italic,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Code,
  Link as LinkIcon,
  Image as ImageIcon,
  Table as TableIcon,
  Undo2,
  Redo2,
  Download,
  Upload,
  FilePlus,
} from "lucide-react";
import { PageHeader, Card, Button, useToast } from "@/components/ui";
import { usePageTitle } from "@/lib/hooks";
import { SampleFeatureBanner, DownloadConfirmDialog, hasDownloadAck } from "@/components/office/SampleDownloadNotice";
import { exportDocx, exportPdf, importDocx } from "@/lib/officeDocuments";

export default function Documents() {
  usePageTitle("Documents");
  const { toast } = useToast();
  const [title, setTitle] = useState("Untitled document");
  const [downloadConfirmOpen, setDownloadConfirmOpen] = useState(false);
  const fileRef = useRef(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Image,
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
      }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({ placeholder: "Start writing, or import a DOCX…" }),
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
    ],
    content: "",
    editorProps: {
      attributes: {
        class: "prose prose-slate max-w-none focus:outline-none min-h-[400px] px-4 py-3",
      },
    },
  });

  function handleNew() {
    setTitle("Untitled document");
    editor?.commands.setContent("");
  }

  // Save means "download to this device" — nothing is stored in the CRM.
  function handleSaveDownload() {
    if (!editor) return;
    if (hasDownloadAck()) {
      handleExportDocx();
    } else {
      setDownloadConfirmOpen(true);
    }
  }

  async function handleExportDocx() {
    if (!editor) return;
    await exportDocx(editor.getJSON(), title);
    toast.success("Document downloaded to your device.");
  }

  async function handleExportPdf() {
    if (!editor) return;
    await exportPdf(editor.getHTML(), title);
    toast.success("PDF exported.");
  }

  async function handleImport(event) {
    const file = event.target.files?.[0];
    if (!file || !editor) return;
    try {
      const { html, warnings } = await importDocx(file);
      editor.commands.setContent(html);
      setTitle(file.name.replace(/\.[^.]+$/, ""));
      if (warnings?.length) {
        toast.message?.(`${warnings.length} import warning(s) — some formatting may differ.`);
      } else {
        toast.success("DOCX imported — ready to edit.");
      }
    } catch (error) {
      toast.error(error.message || "Failed to import DOCX.");
    } finally {
      event.target.value = "";
    }
  }

  function addImage() {
    const url = window.prompt("Image URL");
    if (url) editor?.chain().focus().setImage({ src: url }).run();
  }

  function addLink() {
    const url = window.prompt("Link URL");
    if (url) editor?.chain().focus().setLink({ href: url }).run();
  }

  function addTable() {
    editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  }

  const toolBtn = "p-1.5 rounded hover:bg-slate-100 text-slate-700 disabled:opacity-40";

  return (
    <>
      <PageHeader
        title="Documents"
        description="Write and format documents, then download to save. Import a DOCX to edit it."
        actions={
          <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept=".docx" hidden onChange={handleImport} />
            <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Import
            </Button>
            <Button size="sm" variant="outline" onClick={handleExportPdf}>
              <Download size={14} /> PDF
            </Button>
            <Button size="sm" variant="outline" onClick={handleNew}>
              <FilePlus size={14} /> New
            </Button>
            <Button size="sm" onClick={handleSaveDownload}>
              <Download size={14} /> Download
            </Button>
          </div>
        }
      />

      <SampleFeatureBanner />

      <div>
        {/* Document list removed: documents are downloaded, not stored locally */}
        {/* Editor */}
        <Card className="p-0 overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 text-sm font-medium text-slate-900 focus:outline-none"
              placeholder="Document title"
            />
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 border-b border-slate-200 bg-slate-50">
            <button className={toolBtn} onClick={() => editor?.chain().focus().toggleBold().run()} disabled={!editor?.can().chain().focus().toggleBold().run()}>
              <Bold size={15} />
            </button>
            <button className={toolBtn} onClick={() => editor?.chain().focus().toggleItalic().run()} disabled={!editor?.can().chain().focus().toggleItalic().run()}>
              <Italic size={15} />
            </button>
            <button className={toolBtn} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>
              <Heading1 size={15} />
            </button>
            <button className={toolBtn} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>
              <Heading2 size={15} />
            </button>
            <button className={toolBtn} onClick={() => editor?.chain().focus().toggleBulletList().run()}>
              <List size={15} />
            </button>
            <button className={toolBtn} onClick={() => editor?.chain().focus().toggleOrderedList().run()}>
              <ListOrdered size={15} />
            </button>
            <button className={toolBtn} onClick={() => editor?.chain().focus().toggleBlockquote().run()}>
              <Quote size={15} />
            </button>
            <button className={toolBtn} onClick={() => editor?.chain().focus().toggleCodeBlock().run()}>
              <Code size={15} />
            </button>
            <button className={toolBtn} onClick={addLink}>
              <LinkIcon size={15} />
            </button>
            <button className={toolBtn} onClick={addImage}>
              <ImageIcon size={15} />
            </button>
            <button className={toolBtn} onClick={addTable}>
              <TableIcon size={15} />
            </button>
            <div className="flex-1" />
            <button className={toolBtn} onClick={() => editor?.chain().focus().undo().run()} disabled={!editor?.can().chain().focus().undo().run()}>
              <Undo2 size={15} />
            </button>
            <button className={toolBtn} onClick={() => editor?.chain().focus().redo().run()} disabled={!editor?.can().chain().focus().redo().run()}>
              <Redo2 size={15} />
            </button>
          </div>

          <EditorContent editor={editor} />
        </Card>
      </div>

      <DownloadConfirmDialog
        open={downloadConfirmOpen}
        onClose={() => setDownloadConfirmOpen(false)}
        onConfirm={() => handleExportDocx()}
      />
    </>
  );
}
