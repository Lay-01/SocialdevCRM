"use client";

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  FileText,
  Table as TableIcon,
  ChevronDown,
  Calculator,
  QrCode,
  Clock3,
  FileOutput,
  Files,
  Wrench,
} from "lucide-react";
import { PageHeader, Card, Button } from "@/components/ui";
import { usePageTitle } from "@/lib/hooks";
import { usePermissions } from "@/lib/permissions";
import { SampleFeatureBanner } from "@/components/office/SampleDownloadNotice";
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
  const { can } = usePermissions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTool, setActiveTool] = useState(null);

  function newDocument() {
    setMenuOpen(false);
    navigate("/documents");
  }

  function newSheet() {
    setMenuOpen(false);
    navigate("/sheets");
  }

  return (
    <>
      <PageHeader
        title="Office"
        description="Create documents and spreadsheets — download to save on your device."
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
        <SampleFeatureBanner />
        {/* Documents section */}
        {can("documents", "read") && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-slate-400" />
              <span className="text-sm font-semibold text-slate-900">Documents</span>
                          </div>
            <Button size="sm" variant="ghost" onClick={newDocument} disabled={!can("documents", "write")}>
              <Plus size={14} /> New
            </Button>
          </div>
          <p className="text-xs text-slate-400">Create a document, write it, then download it to your device when you save.</p>
        </Card>
        )}

        {/* Sheets section */}
        {can("sheets", "read") && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TableIcon size={16} className="text-slate-400" />
              <span className="text-sm font-semibold text-slate-900">Spreadsheets</span>
                          </div>
            <Button size="sm" variant="ghost" onClick={newSheet} disabled={!can("sheets", "write")}>
              <Plus size={14} /> New
            </Button>
          </div>
          <p className="text-xs text-slate-400">Create a spreadsheet, add/delete worksheet tabs as needed, then download it to your device when you save.</p>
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
