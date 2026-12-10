"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
  Save,
  Download,
  Upload,
  FilePlus,
  Trash2,
  FileText,
} from "lucide-react";
import { PageHeader, Card, Button, useToast } from "@/components/ui";
import { usePageTitle } from "@/lib/hooks";
import { usePermissions } from "@/lib/permissions";
import {
  listDocuments,
  getDocument,
  saveDocument,
  deleteDocument,
} from "@/lib/db";
import { exportDocx, exportPdf, importDocx } from "@/lib/officeDocuments";

export default function Documents() {
  usePageTitle("Documents");
  const { toast } = useToast();
  const { can } = usePermissions();
  const [docs, setDocs] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [title, setTitle] = useState("Untitled document");
  const [loading, setLoading] = useState(true);
  const fileRef = useRef(null);
  const [searchParams] = useSearchParams();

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

  async function refresh() {
    const rows = await listDocuments();
    setDocs(rows);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  // Handle ?new=1 or ?id=xxx from the Office hub.
  useEffect(() => {
    if (!editor) return;
    const id = searchParams.get("id");
    if (id) {
      handleOpen(id);
    } else if (searchParams.get("new")) {
      handleNew();
    }
  }, [editor, searchParams]);

  async function handleNew() {
    setCurrentId(null);
    setTitle("Untitled document");
    editor?.commands.setContent("");
  }

  async function handleOpen(id) {
    const doc = await getDocument(id);
    if (!doc || !editor) return;
    setCurrentId(doc.id);
    setTitle(doc.title);
    editor.commands.setContent(doc.content || "");
  }

  async function handleSave() {
    if (!editor) return;
    const record = await saveDocument({
      id: currentId,
      title: title.trim() || "Untitled document",
      content: editor.getHTML(),
    });
    setCurrentId(record.id);
    toast.success("Document saved locally.");
    refresh();
  }

  async function handleDelete(id) {
    const deleted = await deleteDocument(id);
    if (!deleted) {
      toast.error("That document could not be deleted — it may belong to another account on this device.");
      refresh();
      return;
    }
    if (currentId === id) handleNew();
    toast.success("Document deleted.");
    refresh();
  }

  async function handleExportDocx() {
    if (!editor) return;
    await exportDocx(editor.getJSON(), title);
    toast.success("DOCX exported.");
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
      setCurrentId(null);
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
        description="Write and format documents locally. Export to Word or PDF."
        actions={
          <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept=".docx" hidden onChange={handleImport} />
            <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Import
            </Button>
            <Button size="sm" variant="outline" onClick={handleExportDocx}>
              <Download size={14} /> DOCX
            </Button>
            <Button size="sm" variant="outline" onClick={handleExportPdf}>
              <Download size={14} /> PDF
            </Button>
            <Button size="sm" onClick={handleSave}>
              <Save size={14} /> Save
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
        {/* Document list */}
        <Card className="p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              My Documents
            </span>
            <Button size="sm" variant="ghost" onClick={handleNew} disabled={!can("documents", "write")}>
              <FilePlus size={14} /> New
            </Button>
          </div>
          <div className="space-y-1 max-h-[70vh] overflow-y-auto">
            {loading ? (
              <p className="text-xs text-slate-400 p-2">Loading…</p>
            ) : docs.length === 0 ? (
              <p className="text-xs text-slate-400 p-2">No saved documents yet.</p>
            ) : (
              docs.map((doc) => (
                <div
                  key={doc.id}
                  className={`flex items-center justify-between px-2 py-1.5 rounded-lg cursor-pointer ${
                    currentId === doc.id ? "bg-slate-100" : "hover:bg-slate-50"
                  }`}
                  onClick={() => handleOpen(doc.id)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText size={14} className="text-slate-400 shrink-0" />
                    <span className="text-xs text-slate-700 truncate">{doc.title}</span>
                  </div>
                  <button
                    className="text-slate-400 hover:text-rose-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(doc.id);
                    }}
                    disabled={!can("documents", "delete")}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>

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
    </>
  );
}
