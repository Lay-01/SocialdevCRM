"use client";

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  FileText,
  Table as TableIcon,
  Trash2,
  ChevronDown,
  Calculator,
  QrCode,
  Clock3,
  FileOutput,
  Files,
  Wrench,
} from "lucide-react";
import { PageHeader, Card, Button, useToast } from "@/components/ui";
import { usePageTitle } from "@/lib/hooks";
import { usePermissions } from "@/lib/permissions";
import {
  listDocuments,
  deleteDocument,
  listSheets,
  deleteSheet,
} from "@/lib/db";
import DocumentUtilities from "./DocumentUtilities";
import OfficeAdvancedTools from "./OfficeAdvancedTools";
import "./office.css";

const OFFICE_TOOLS = [
  { id: "document-utilities", icon: Files, name: "Document Utilities", description: "Count, clean, compare and transform text in your browser.", available: true },
  { id: "calculators", icon: Calculator, name: "Calculators", description: "Everyday calculations for work and planning.", available: true },
  { id: "qr-generator", icon: QrCode, name: "QR Generator", description: "Create QR codes for links and contact details.", available: true },
  { id: "date-time", icon: Clock3, name: "Date & Time Tools", description: "Convert, compare and calculate dates and times.", available: true },
  { id: "pdf-tools", icon: FileOutput, name: "PDF Tools", description: "Useful PDF actions for your everyday documents.", available: true },
  { id: "file-converter", icon: Wrench, name: "File Converter", description: "Convert common files directly in your browser.", available: true },
];

export default function Office() {
  usePageTitle("Office");
  const navigate = useNavigate();
  const { toast } = useToast();
  const { can } = usePermissions();
  const [docs, setDocs] = useState([]);
  const [sheets, setSheets] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTool, setActiveTool] = useState(null);

  async function refresh() {
    const [d, s] = await Promise.all([
      can("documents", "read") ? listDocuments() : [],
      can("sheets", "read") ? listSheets() : [],
    ]);
    setDocs(d);
    setSheets(s);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  function newDocument() {
    setMenuOpen(false);
    navigate("/documents?new=1");
  }

  function newSheet() {
    setMenuOpen(false);
    navigate("/sheets?new=1");
  }

  async function removeDoc(id) {
    const deleted = await deleteDocument(id);
    if (!deleted) {
      toast.error("That document could not be deleted — it may belong to another account on this device.");
    } else {
      toast.success("Document deleted.");
    }
    refresh();
  }

  async function removeSheet(id) {
    const deleted = await deleteSheet(id);
    if (!deleted) {
      toast.error("That spreadsheet could not be deleted — it may belong to another account on this device.");
    } else {
      toast.success("Spreadsheet deleted.");
    }
    refresh();
  }

  return (
    <>
      <PageHeader
        title="Office"
        description="Create and manage documents and spreadsheets — saved locally on your device."
        actions={
          <div className="relative">
            <Button size="sm" onClick={() => setMenuOpen((v) => !v)}>
              <Plus size={15} /> Create <ChevronDown size={14} />
            </Button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 mt-1 z-20 w-52 rounded-lg border border-slate-200 bg-white shadow-lg p-1">
                  {can("documents", "write") && (
                  <button
                    className="flex items-center gap-2 w-full px-3 py-2 text-sm text-slate-700 rounded hover:bg-slate-50"
                    onClick={newDocument}
                  >
                    <FileText size={15} className="text-slate-400" /> New Document
                  </button>
                  )}
                  {can("sheets", "write") && (
                  <button
                    className="flex items-center gap-2 w-full px-3 py-2 text-sm text-slate-700 rounded hover:bg-slate-50"
                    onClick={newSheet}
                  >
                    <TableIcon size={15} className="text-slate-400" /> New Spreadsheet
                  </button>
                  )}
                </div>
              </>
            )}
          </div>
        }
      />

      <div className="space-y-6">
        {/* Documents section */}
        {can("documents", "read") && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-slate-400" />
              <span className="text-sm font-semibold text-slate-900">Documents</span>
              <span className="text-[10px] text-slate-400">{docs.length}</span>
            </div>
            <Button size="sm" variant="ghost" onClick={newDocument} disabled={!can("documents", "write")}>
              <Plus size={14} /> New
            </Button>
          </div>
          {loading ? (
            <p className="text-xs text-slate-400">Loading…</p>
          ) : docs.length === 0 ? (
            <p className="text-xs text-slate-400">No documents yet. Click Create to add one.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {docs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  onClick={() => navigate(`/documents?id=${doc.id}`)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText size={15} className="text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-700 truncate">{doc.title}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(doc.updatedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {can("documents", "delete") && (
                  <button
                    className="text-slate-400 hover:text-rose-600 ml-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeDoc(doc.id);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
        )}

        {/* Sheets section */}
        {can("sheets", "read") && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TableIcon size={16} className="text-slate-400" />
              <span className="text-sm font-semibold text-slate-900">Spreadsheets</span>
              <span className="text-[10px] text-slate-400">{sheets.length}</span>
            </div>
            <Button size="sm" variant="ghost" onClick={newSheet} disabled={!can("sheets", "write")}>
              <Plus size={14} /> New
            </Button>
          </div>
          {loading ? (
            <p className="text-xs text-slate-400">Loading…</p>
          ) : sheets.length === 0 ? (
            <p className="text-xs text-slate-400">No spreadsheets yet. Click Create to add one.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {sheets.map((sheet) => (
                <div
                  key={sheet.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  onClick={() => navigate(`/sheets?id=${sheet.id}`)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <TableIcon size={15} className="text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-700 truncate">{sheet.title}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(sheet.updatedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {can("sheets", "delete") && (
                  <button
                    className="text-slate-400 hover:text-rose-600 ml-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeSheet(sheet.id);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
        )}

        <section className="office-tools-section">
          <div className="office-tools-heading">
            <div>
              <h2>Office Tools</h2>
              <p>Simple utilities to make everyday work easier.</p>
            </div>
          </div>
          <div className="office-tools-grid">
            {OFFICE_TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <article className="office-tool-card" key={tool.id}>
                  <div className="office-tool-icon"><Icon size={20} /></div>
                  <div className="office-tool-copy"><h3>{tool.name}</h3><p>{tool.description}</p></div>
                  <Button size="sm" variant={tool.available ? "primary" : "secondary"} disabled={!tool.available} onClick={() => setActiveTool(tool.id)}>
                    {tool.available ? "Open" : "Coming soon"}
                  </Button>
                </article>
              );
            })}
          </div>
        </section>

        {activeTool === "document-utilities" && <DocumentUtilities onClose={() => setActiveTool(null)} />}
        {activeTool && activeTool !== "document-utilities" && <OfficeAdvancedTools tool={activeTool} onClose={() => setActiveTool(null)} />}
      </div>
    </>
  );
}
