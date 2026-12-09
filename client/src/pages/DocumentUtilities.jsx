import { useMemo, useState } from "react";
import { ArrowLeft, Clipboard, Copy, Download, FileText, ListChecks, RefreshCw, Search, Sparkles, Trash2 } from "lucide-react";
import { Button, Card, Input, Textarea, useToast } from "@/components/ui";

const TOOLS = [
  { id: "word-counter", label: "Word Counter", icon: FileText },
  { id: "case-converter", label: "Text Case Converter", icon: Sparkles },
  { id: "duplicates", label: "Remove Duplicate Lines", icon: ListChecks },
  { id: "find-replace", label: "Find & Replace", icon: Search },
  { id: "comparison", label: "Text Comparison", icon: RefreshCw },
  { id: "cleaner", label: "Text Cleaner", icon: Trash2 },
  { id: "formatter", label: "Text Formatter", icon: Clipboard },
];

function downloadText(filename, text) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function ToolActions({ value, filename = "document-utility.txt", onClear }) {
  const toast = useToast();
  async function copy() {
    if (!value) return toast.error("There is no result to copy.");
    try { await navigator.clipboard.writeText(value); toast.success("Copied to clipboard."); }
    catch { toast.error("Clipboard access is unavailable."); }
  }
  return <div className="office-util-actions"><Button size="sm" variant="secondary" onClick={copy}><Copy size={14} /> Copy</Button><Button size="sm" variant="secondary" onClick={() => downloadText(filename, value)} disabled={!value}><Download size={14} /> Download TXT</Button>{onClear && <Button size="sm" variant="ghost" onClick={onClear}><Trash2 size={14} /> Clear</Button>}</div>;
}

function WordCounter() {
  const [text, setText] = useState("");
  const stats = useMemo(() => ({
    words: text.trim() ? text.trim().split(/\s+/).length : 0,
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, "").length,
    sentences: text.split(/[.!?]+/).filter((item) => item.trim()).length,
    paragraphs: text.split(/\n\s*\n/).filter((item) => item.trim()).length,
  }), [text]);
  return <UtilityCard title="Word Counter" description="See the key statistics for your text as you type."><textarea className="office-util-textarea office-util-tall" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste or type your text here..." /><div className="office-stat-grid">{Object.entries(stats).map(([label, value]) => <div className="office-stat" key={label}><strong>{value}</strong><span>{label === "charactersNoSpaces" ? "Characters (no spaces)" : label[0].toUpperCase() + label.slice(1)}</span></div>)}</div><ToolActions value={text} filename="word-counter-text.txt" onClear={() => setText("")} /></UtilityCard>;
}

function TextCaseConverter() {
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const transform = (type) => {
    const sentence = text.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (_, start, letter) => `${start}${letter.toUpperCase()}`);
    const title = text.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
    setResult(type === "upper" ? text.toUpperCase() : type === "lower" ? text.toLowerCase() : type === "title" ? title : type === "sentence" ? sentence : [...text].map((letter) => letter === letter.toUpperCase() ? letter.toLowerCase() : letter.toUpperCase()).join(""));
  };
  return <UtilityCard title="Text Case Converter" description="Convert text into the case you need. "><textarea className="office-util-textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder="Enter text to convert..." /><div className="office-button-row">{[["upper", "UPPERCASE"], ["lower", "lowercase"], ["title", "Title Case"], ["sentence", "Sentence case"], ["toggle", "Toggle Case"]].map(([type, label]) => <Button size="sm" variant="secondary" key={type} onClick={() => transform(type)}>{label}</Button>)}</div><textarea className="office-util-textarea" value={result} readOnly placeholder="Converted text appears here..." /><ToolActions value={result} filename="converted-text.txt" onClear={() => { setText(""); setResult(""); }} /></UtilityCard>;
}

function DuplicateLines() {
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  function removeDuplicates() { const seen = new Set(); setResult(text.split("\n").filter((line) => { if (seen.has(line)) return false; seen.add(line); return true; }).join("\n")); }
  return <UtilityCard title="Remove Duplicate Lines" description="Remove repeated lines while keeping the first occurrence in place."><textarea className="office-util-textarea office-util-tall" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste multiline text here..." /><div className="office-button-row"><Button onClick={removeDuplicates}>Remove duplicates</Button></div><textarea className="office-util-textarea office-util-tall" value={result} readOnly placeholder="Cleaned lines appear here..." /><ToolActions value={result} filename="unique-lines.txt" onClear={() => { setText(""); setResult(""); }} /></UtilityCard>;
}

function FindReplace() {
  const [text, setText] = useState(""); const [find, setFind] = useState(""); const [replace, setReplace] = useState(""); const [result, setResult] = useState("");
  function replaceText(all) { if (!find) return setResult(text); setResult(all ? text.split(find).join(replace) : text.replace(find, replace)); }
  return <UtilityCard title="Find & Replace" description="Replace one match or every match in a block of text."><textarea className="office-util-textarea office-util-tall" value={text} onChange={(e) => { setText(e.target.value); setResult(""); }} placeholder="Enter text to edit..." /><div className="office-form-grid"><Input label="Find" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Text to find" /><Input label="Replace with" value={replace} onChange={(e) => setReplace(e.target.value)} placeholder="Replacement text" /></div><div className="office-button-row"><Button size="sm" onClick={() => replaceText(false)}>Replace one</Button><Button size="sm" variant="secondary" onClick={() => replaceText(true)}>Replace all</Button></div><textarea className="office-util-textarea office-util-tall" value={result} onChange={(e) => setResult(e.target.value)} placeholder="Result appears here..." /><ToolActions value={result} filename="find-replace-result.txt" onClear={() => { setText(""); setFind(""); setReplace(""); setResult(""); }} /></UtilityCard>;
}

function TextComparison() {
  const [left, setLeft] = useState(""); const [right, setRight] = useState("");
  const rows = useMemo(() => { const a = left.split("\n"); const b = right.split("\n"); return Array.from({ length: Math.max(a.length, b.length) }, (_, index) => ({ left: a[index] || "", right: b[index] || "", type: a[index] === b[index] ? "same" : a[index] === undefined ? "added" : b[index] === undefined ? "removed" : "modified" })); }, [left, right]);
  return <UtilityCard title="Text Comparison" description="Compare two texts line by line and see what changed."><div className="office-form-grid office-comparison-inputs"><Textarea label="Original text" value={left} onChange={(e) => setLeft(e.target.value)} placeholder="Original text..." /><Textarea label="New text" value={right} onChange={(e) => setRight(e.target.value)} placeholder="Updated text..." /></div><div className="office-diff" aria-live="polite">{rows.length === 1 && !left && !right ? <p className="office-empty">Enter text in both panels to compare.</p> : rows.map((row, index) => <div className={`office-diff-row ${row.type}`} key={index}><span>{row.left || " "}</span><span>{row.right || " "}</span></div>)}</div><div className="office-diff-legend"><span className="same">Unchanged</span><span className="added">Added</span><span className="removed">Removed</span><span className="modified">Modified</span></div></UtilityCard>;
}

function TextCleaner() {
  const [text, setText] = useState(""); const [result, setResult] = useState("");
  function clean() { const lines = text.split("\n").map((line) => line.trim().replace(/[ \t]+/g, " ")); setResult(lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()); }
  return <UtilityCard title="Text Cleaner" description="Clean pasted text by removing extra spaces and unnecessary blank lines."><textarea className="office-util-textarea office-util-tall" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste text from another source..." /><Button onClick={clean}>Clean text</Button><textarea className="office-util-textarea office-util-tall" value={result} onChange={(e) => setResult(e.target.value)} placeholder="Cleaned text appears here..." /><ToolActions value={result} filename="cleaned-text.txt" onClear={() => { setText(""); setResult(""); }} /></UtilityCard>;
}

function TextFormatter() {
  const [text, setText] = useState(""); const [result, setResult] = useState("");
  function format() { const lines = text.split("\n").map((line) => line.trim()).filter(Boolean); setResult(lines.map((line) => /^[-*•]\s*/.test(line) ? `• ${line.replace(/^[-*•]\s*/, "")}` : /^\d+[.)]\s*/.test(line) ? line.replace(/^(\d+)[.)]\s*/, "$1. ") : line).join("\n\n")); }
  return <UtilityCard title="Text Formatter" description="Turn copied plain text into clean paragraphs and consistent lists."><textarea className="office-util-textarea office-util-tall" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste paragraphs or lists here..." /><Button onClick={format}>Format text</Button><textarea className="office-util-textarea office-util-tall" value={result} onChange={(e) => setResult(e.target.value)} placeholder="Formatted text appears here..." /><ToolActions value={result} filename="formatted-text.txt" onClear={() => { setText(""); setResult(""); }} /></UtilityCard>;
}

function UtilityCard({ title, description, children }) { return <Card className="office-util-card"><div className="office-util-card-heading"><div><h3>{title}</h3><p>{description}</p></div></div>{children}</Card>; }

export default function DocumentUtilities({ onClose }) {
  const [active, setActive] = useState("word-counter");
  const Tool = { "word-counter": WordCounter, "case-converter": TextCaseConverter, duplicates: DuplicateLines, "find-replace": FindReplace, comparison: TextComparison, cleaner: TextCleaner, formatter: TextFormatter }[active];
  return <section className="office-utilities-workspace"><div className="office-utilities-header"><div><div className="office-utilities-kicker"><FileText size={15} /> Document Utilities</div><h2>Work with text in your browser</h2><p>Nothing is uploaded or saved automatically.</p></div><Button size="sm" variant="ghost" onClick={onClose}><ArrowLeft size={15} /> Back to Office</Button></div><div className="office-utilities-layout"><nav className="office-utilities-nav" aria-label="Document utilities">{TOOLS.map(({ id, label, icon: Icon }) => <button type="button" className={active === id ? "active" : ""} key={id} onClick={() => setActive(id)}><Icon size={16} /> {label}</button>)}</nav><div className="office-utility-content"><Tool /></div></div></section>;
}
