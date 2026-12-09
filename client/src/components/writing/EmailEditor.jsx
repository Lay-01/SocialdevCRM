"use client";

import { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { Mark } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import {
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  List,
  ListOrdered,
  Link as LinkIcon,
  Undo2,
  Redo2,
  Maximize2,
  Minimize2,
} from "lucide-react";

const FontColor = Mark.create({
  name: "fontColor",
  addAttributes() {
    return { color: { default: "#000000", parseHTML: (element) => element.style.color || element.getAttribute("data-color"), renderHTML: (attributes) => ({ style: `color: ${attributes.color}`, "data-color": attributes.color }) } };
  },
  parseHTML() { return [{ tag: "span[data-color]" }, { style: "color" }]; },
  renderHTML({ HTMLAttributes }) { return ["span", HTMLAttributes, 0]; },
  addCommands() { return { setFontColor: (color) => ({ chain }) => chain().setMark(this.name, { color }).run(), unsetFontColor: () => ({ chain }) => chain().unsetMark(this.name).run() }; },
});

/**
 * Rich-text email editor (Tiptap) with a formatting toolbar and fullscreen.
 * Page-scoped: used only by the Writing Assistant email writer.
 * Props:
 *  - value: HTML string (controlled)
 *  - onChange(html, text): fired on every edit
 *  - placeholder
 */
export default function EmailEditor({ value = "", onChange, placeholder = "Start writing your email..." }) {
  const [fullscreen, setFullscreen] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false }),
      FontColor,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: "wa-editor-content max-w-none focus:outline-none min-h-[360px] px-4 py-3 text-[15px] leading-relaxed",
        style: "caret-color: #000000;",
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange?.(ed.getHTML(), ed.getText());
    },
  });

  // Sync external value (e.g. AI-generated) into the editor.
  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editor]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") setFullscreen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function addLink() {
    const url = window.prompt("Link URL");
    if (url) editor?.chain().focus().setLink({ href: url }).run();
  }

  const btn = "wa-editor-button rounded p-1.5 disabled:opacity-40";
  const colors = ["#000000", "#4b5563", "#2563eb", "#b91c1c", "#15803d", "#9333ea"];

  return (
    <div
      className={
        fullscreen
          ? "wa-editor fixed inset-0 z-50 flex flex-col"
          : "wa-editor flex flex-col rounded-[14px]"
      }
    >
      <div className="wa-editor-toolbar flex flex-wrap items-center gap-1 px-2 py-1.5">
        <button type="button" className={btn} onClick={() => editor?.chain().focus().toggleBold().run()} disabled={!editor?.can().chain().focus().toggleBold().run()} title="Bold">
          <Bold size={15} />
        </button>
        <button type="button" className={btn} onClick={() => editor?.chain().focus().toggleItalic().run()} disabled={!editor?.can().chain().focus().toggleItalic().run()} title="Italic">
          <Italic size={15} />
        </button>
        <button type="button" className={btn} onClick={() => editor?.chain().focus().toggleUnderline().run()} disabled={!editor?.can().chain().focus().toggleUnderline().run()} title="Underline">
          <Underline size={15} />
        </button>
        <button type="button" className={btn} onClick={() => editor?.chain().focus().setTextAlign("left").run()} title="Align left">
          <AlignLeft size={15} />
        </button>
        <button type="button" className={btn} onClick={() => editor?.chain().focus().setTextAlign("center").run()} title="Align center">
          <AlignCenter size={15} />
        </button>
        <button type="button" className={btn} onClick={() => editor?.chain().focus().toggleBulletList().run()} title="Bullet list">
          <List size={15} />
        </button>
        <button type="button" className={btn} onClick={() => editor?.chain().focus().toggleOrderedList().run()} title="Numbered list">
          <ListOrdered size={15} />
        </button>
        <button type="button" className={btn} onClick={addLink} title="Link">
          <LinkIcon size={15} />
        </button>
        <label className="wa-color-control" title="Font color">
          <span style={{ backgroundColor: editor?.getAttributes("fontColor").color || "#000000" }} />
          <input type="color" value={editor?.getAttributes("fontColor").color || "#000000"} onChange={(event) => editor?.chain().focus().setFontColor(event.target.value).run()} aria-label="Choose font color" />
        </label>
        <div className="wa-color-presets">{colors.map((color) => <button key={color} type="button" title={`Font color ${color}`} style={{ backgroundColor: color }} onClick={() => editor?.chain().focus().setFontColor(color).run()} />)}</div>
        <div className="flex-1" />
        <button type="button" className={btn} onClick={() => editor?.chain().focus().undo().run()} disabled={!editor?.can().chain().focus().undo().run()} title="Undo">
          <Undo2 size={15} />
        </button>
        <button type="button" className={btn} onClick={() => editor?.chain().focus().redo().run()} disabled={!editor?.can().chain().focus().redo().run()} title="Redo">
          <Redo2 size={15} />
        </button>
        <button type="button" className={btn} onClick={() => setFullscreen((v) => !v)} title={fullscreen ? "Exit fullscreen" : "Fullscreen"}>
          {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      </div>
      <div className={fullscreen ? "flex-1 overflow-y-auto" : ""}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
