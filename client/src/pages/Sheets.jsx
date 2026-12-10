"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { createUniver } from "@univerjs/presets";
import sheetsCoreLocale from "@univerjs/preset-sheets-core/locales/en-US";
import dataValidationLocale from "@univerjs/preset-sheets-data-validation/locales/en-US";
import conditionalFormattingLocale from "@univerjs/preset-sheets-conditional-formatting/locales/en-US";
import filterLocale from "@univerjs/preset-sheets-filter/locales/en-US";
import sortLocale from "@univerjs/preset-sheets-sort/locales/en-US";
import tableLocale from "@univerjs/preset-sheets-table/locales/en-US";
import drawingLocale from "@univerjs/preset-sheets-drawing/locales/en-US";
import hyperLinkLocale from "@univerjs/preset-sheets-hyper-link/locales/en-US";
import findReplaceLocale from "@univerjs/preset-sheets-find-replace/locales/en-US";
import noteLocale from "@univerjs/preset-sheets-note/locales/en-US";
import { UniverSheetsCorePreset } from "@univerjs/presets/preset-sheets-core";
import { UniverSheetsDataValidationPreset } from "@univerjs/preset-sheets-data-validation";
import { UniverSheetsConditionalFormattingPreset } from "@univerjs/preset-sheets-conditional-formatting";
import { UniverSheetsFilterPreset } from "@univerjs/preset-sheets-filter";
import { UniverSheetsSortPreset } from "@univerjs/preset-sheets-sort";
import { UniverSheetsTablePreset } from "@univerjs/preset-sheets-table";
import { UniverSheetsDrawingPreset } from "@univerjs/preset-sheets-drawing";
import { UniverSheetsHyperLinkPreset } from "@univerjs/preset-sheets-hyper-link";
import { UniverSheetsFindReplacePreset } from "@univerjs/preset-sheets-find-replace";
import { UniverSheetsNotePreset } from "@univerjs/preset-sheets-note";
import "@univerjs/presets/lib/styles/preset-sheets-core.css";
import {
  Save,
  Download,
  Upload,
  FilePlus,
  Trash2,
  Table as TableIcon,
  Maximize2,
  Minimize2,
  FileSpreadsheet,
  ImagePlus,
  Undo2,
  Redo2,
  Plus,
} from "lucide-react";
import { PageHeader, Card, Button, useToast } from "@/components/ui";
import { usePageTitle } from "@/lib/hooks";
import { listSheets, getSheet, saveSheet, deleteSheet, currentScopeKey } from "@/lib/db";
import {
  createBlankWorkbook,
  normalizeWorkbookSnapshot,
  exportXlsx,
  exportCsv,
  exportTsv,
  importSpreadsheet,
} from "@/lib/officeSheets";

function activeWorkbookKey() { return `tsd_office_active_workbook:${currentScopeKey()}`; }
const UNIVER_LOCALES = {
  enUS: {
    ...sheetsCoreLocale,
    ...dataValidationLocale,
    ...conditionalFormattingLocale,
    ...filterLocale,
    ...sortLocale,
    ...tableLocale,
    ...drawingLocale,
    ...hyperLinkLocale,
    ...findReplaceLocale,
    ...noteLocale,
  },
};

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the image file."));
    reader.onload = () => {
      const source = reader.result;
      const image = new Image();
      image.onerror = () => reject(new Error("The selected file is not a valid image."));
      image.onload = () => resolve({ source, width: image.naturalWidth, height: image.naturalHeight });
      image.src = source;
    };
    reader.readAsDataURL(file);
  });
}

export default function Sheets() {
  usePageTitle("Sheets");
  const { toast } = useToast();
  const containerRef = useRef(null);
  const univerRef = useRef(null);
  const univerAPI = useRef(null);
  const fileRef = useRef(null);
  const imageFileRef = useRef(null);

  const [sheets, setSheets] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [title, setTitle] = useState("Untitled spreadsheet");
  const [pendingSnapshot, setPendingSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [univerError, setUniverError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [saveState, setSaveState] = useState("saved");
  const autosaveTimerRef = useRef(null);
  const handleSaveRef = useRef(null);
  const titleRef = useRef(title);
  const currentIdRef = useRef(currentId);

  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  useEffect(() => {
    currentIdRef.current = currentId;
  }, [currentId]);

  // Exit fullscreen with Escape.
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") setIsFullscreen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function refresh() {
    const rows = await listSheets();
    setSheets(rows);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  // Handle ?new=1 or ?id=xxx from the Office hub. A previously autosaved
  // workbook is recovered when the browser is refreshed on a new workbook URL.
  useEffect(() => {
    let cancelled = false;
    async function resolveWorkbook() {
      const id = searchParams.get("id");
      const draftId = searchParams.get("new") ? localStorage.getItem(activeWorkbookKey()) : null;
      const targetId = id || draftId;
      if (targetId) {
        const record = await getSheet(targetId);
        if (cancelled || !record) return;
        setCurrentId(targetId);
        currentIdRef.current = targetId;
        setTitle(record.title);
        titleRef.current = record.title;
        setPendingSnapshot(null);
        setSaveState("saved");
        return;
      }
      if (!cancelled && searchParams.get("new")) {
        setCurrentId(null);
        currentIdRef.current = null;
        setPendingSnapshot(null);
      }
    }
    resolveWorkbook();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  // (Re)mount Univer whenever the active sheet or an imported snapshot changes.
  useEffect(() => {
    let cancelled = false;
    let frame = null;
    const container = containerRef.current;

    async function mount() {
      let snapshot = pendingSnapshot;
      if (!snapshot && currentId) {
        const record = await getSheet(currentId);
        snapshot = record?.data || null;
      }
      // Univer does not create a visible grid when initialized without a
      // workbook. New workbooks must receive the same valid snapshot shape as
      // imported and recovered workbooks.
      snapshot = normalizeWorkbookSnapshot(snapshot, titleRef.current);
      if (cancelled || !container) return;

      // Wait one frame so the container has its final layout size before Univer measures it.
      frame = requestAnimationFrame(() => {
        if (cancelled || !container) return;
        try {
          setUniverError(null);
          container.innerHTML = "";
          const preset = UniverSheetsCorePreset({
            container,
            header: true,
            toolbar: true,
            formulaBar: true,
            footer: true,
            menu: true,
            contextMenu: true,
          });
          const { univer, univerAPI: api } = createUniver({
            locale: "enUS",
            locales: UNIVER_LOCALES,
            presets: [
              preset,
              UniverSheetsDataValidationPreset(),
              UniverSheetsConditionalFormattingPreset(),
              UniverSheetsFilterPreset(),
              UniverSheetsSortPreset(),
              UniverSheetsTablePreset(),
              // Univer's option is a byte limit, not a boolean. Passing true
              // coerces the limit to 1 byte and rejects practically every image.
              UniverSheetsDrawingPreset({ allowImageSize: Number.MAX_SAFE_INTEGER }),
              UniverSheetsHyperLinkPreset(),
              UniverSheetsFindReplacePreset(),
              UniverSheetsNotePreset(),
            ],
          });
          // Univer 0.25 creates the shell first; workbook snapshots are loaded
          // through the facade API. Passing `data` to createUniver is ignored
          // by this version and leaves the editor with an empty shell.
          api.createWorkbook(snapshot);
          univerRef.current = univer;
          univerAPI.current = api;

          // Univer emits one command event for edits, formatting, paste,
          // inserts, sheet changes, and undo/redo. Use it for local recovery.
          const workbook = api.getActiveWorkbook();
          const subscription = workbook?.onCommandExecuted?.(() => {
            setSaveState("saving");
            clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = setTimeout(() => {
              handleSaveRef.current?.({ silent: true });
            }, 1200);
          });
          univerRef.current.__commandSubscription = subscription;
        } catch (err) {
          setUniverError(err?.message || String(err));
        }
      });
    }

    mount();

    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      try {
        univerRef.current?.__commandSubscription?.dispose?.();
        univerRef.current?.dispose?.();
      } catch {
        // ignore dispose errors
      }
      univerRef.current = null;
      univerAPI.current = null;
    };
  }, [currentId, pendingSnapshot, reloadKey]);

  function currentSnapshot() {
    try {
      return normalizeWorkbookSnapshot(
        univerAPI.current?.getActiveWorkbook()?.save(),
        titleRef.current
      );
    } catch {
      return createBlankWorkbook(titleRef.current);
    }
  }

  async function handleNew() {
    clearTimeout(autosaveTimerRef.current);
    setCurrentId(null);
    currentIdRef.current = null;
    localStorage.removeItem(activeWorkbookKey());
    setTitle("Untitled spreadsheet");
    titleRef.current = "Untitled spreadsheet";
    setPendingSnapshot(null);
    setSaveState("saved");
    setReloadKey((k) => k + 1);
  }

  async function handleOpen(id) {
    const record = await getSheet(id);
    if (!record) return;
    setCurrentId(id);
    currentIdRef.current = id;
    setTitle(record.title);
    titleRef.current = record.title;
    setPendingSnapshot(null);
    setSaveState("saved");
  }

  async function handleSave({ silent = false } = {}) {
    if (!univerAPI.current) return;
    setSaveState("saving");
    const snapshot = currentSnapshot();
    try {
      const record = await saveSheet({
        id: currentIdRef.current,
        title: titleRef.current.trim() || "Untitled spreadsheet",
        data: snapshot,
      });
      setCurrentId(record.id);
      currentIdRef.current = record.id;
      localStorage.setItem(activeWorkbookKey(), record.id);
      setPendingSnapshot(null);
      setSaveState("saved");
      if (!silent) toast.success("Spreadsheet saved locally.");
      refresh();
    } catch (error) {
      setSaveState("failed");
      if (!silent) toast.error(error.message || "Could not save spreadsheet locally.");
    }
  }

  handleSaveRef.current = handleSave;

  async function handleDelete(id) {
    const wasCurrent = currentIdRef.current === id;
    // Update the visible list immediately instead of waiting for Dexie's
    // readback, so deletion is reflected in the UI in the same event.
    setSheets((items) => items.filter((sheet) => sheet.id !== id));
    if (wasCurrent) await handleNew();

    try {
      const deleted = await deleteSheet(id);
      if (!deleted) {
        await refresh();
        toast.error("That spreadsheet could not be deleted — it may belong to another account on this device.");
        return;
      }
      if (localStorage.getItem(activeWorkbookKey()) === id) {
        localStorage.removeItem(activeWorkbookKey());
      }
      toast.success("Spreadsheet deleted.");
    } catch (error) {
      await refresh();
      toast.error(error.message || "Could not delete spreadsheet.");
    }
  }

  function handleExport() {
    exportXlsx(currentSnapshot(), title);
    toast.success("XLSX exported.");
  }

  function handleExportCsv() {
    const workbook = currentSnapshot();
    const activeSheet = univerAPI.current?.getActiveWorkbook?.()?.getActiveSheet?.();
    exportCsv(workbook, title, activeSheet?.getSheetId?.() || workbook.sheetOrder?.[0]);
    toast.success("Current worksheet exported as CSV.");
  }

  function handleExportTsv() {
    const workbook = currentSnapshot();
    const activeSheet = univerAPI.current?.getActiveWorkbook?.()?.getActiveSheet?.();
    exportTsv(workbook, title, activeSheet?.getSheetId?.() || workbook.sheetOrder?.[0]);
    toast.success("Current worksheet exported as TSV.");
  }

  async function handleInsertImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const api = univerAPI.current;
      const workbook = api?.getActiveWorkbook?.();
      const worksheet = workbook?.getActiveSheet?.();
      if (!worksheet?.newOverGridImage || !worksheet.insertImages) {
        throw new Error("The spreadsheet is still loading. Try again in a moment.");
      }

      const { source, width, height } = await readImageFile(file);
      const currentCell = worksheet.getSelection?.()?.getCurrentCell?.();
      const column = Number.isFinite(currentCell?.actualColumn) ? currentCell.actualColumn : 0;
      const row = Number.isFinite(currentCell?.actualRow) ? currentCell.actualRow : 0;
      const base64Type = api?.Enum?.ImageSourceType?.BASE64 || "BASE64";
      const image = await worksheet
        .newOverGridImage()
        .setSource(source, base64Type)
        .setColumn(column)
        .setRow(row)
        .setWidth(width)
        .setHeight(height)
        .buildAsync();

      worksheet.insertImages([image]);
      setSaveState("saving");
      toast.success("Image inserted at its original size.");
    } catch (error) {
      toast.error(error.message || "Could not insert image.");
    } finally {
      event.target.value = "";
    }
  }

  function scheduleAutosave() {
    setSaveState("saving");
    clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      handleSaveRef.current?.({ silent: true });
    }, 1200);
  }

  function handleAddWorksheet() {
    const workbook = univerAPI.current?.getActiveWorkbook?.();
    if (!workbook?.insertSheet) {
      toast.error("The spreadsheet is still loading. Try again in a moment.");
      return;
    }
    try {
      const existing = workbook.getSheets?.() || [];
      // Count-based names collide after deletions (Sheet2 deleted, next add
      // tries Sheet2 again) and Univer silently rejects duplicate names,
      // so pick the first unused SheetN.
      const names = new Set(
        existing.map((sheet) => sheet.getSheetName?.() || sheet.name).filter(Boolean)
      );
      let suffix = existing.length + 1;
      let name = `Sheet${suffix}`;
      while (names.has(name)) {
        suffix += 1;
        name = `Sheet${suffix}`;
      }
      workbook.insertSheet(name);
      const after = workbook.getSheets?.().length || 0;
      if (after <= existing.length) {
        toast.error("Could not add a worksheet. Please try again.");
        return;
      }
      scheduleAutosave();
      toast.success(`Worksheet "${name}" added.`);
    } catch (error) {
      toast.error(error.message || "Could not add a worksheet.");
    }
  }

  function handleDeleteWorksheet() {
    const workbook = univerAPI.current?.getActiveWorkbook?.();
    if (!workbook?.deleteSheet) {
      toast.error("The spreadsheet is still loading. Try again in a moment.");
      return;
    }
    try {
      const existing = workbook.getSheets?.() || [];
      if (existing.length <= 1) {
        toast.error("A spreadsheet must keep at least one worksheet.");
        return;
      }
      const active = workbook.getActiveSheet?.();
      const activeId = active?.getSheetId?.();
      if (!activeId) {
        toast.error("No active worksheet to delete.");
        return;
      }
      const activeName = active?.getSheetName?.() || "Active worksheet";
      const removed = workbook.deleteSheet(activeId);
      const after = workbook.getSheets?.().length || 0;
      if (!removed || after >= existing.length) {
        toast.error(`Could not delete worksheet "${activeName}".`);
        return;
      }
      scheduleAutosave();
      toast.success(`Worksheet "${activeName}" deleted.`);
    } catch (error) {
      toast.error(error.message || "Could not delete the worksheet.");
    }
  }

  function handleUndo() {
    univerAPI.current?.undo?.();
  }

  function handleRedo() {
    univerAPI.current?.redo?.();
  }

  async function handleImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const snapshot = await importSpreadsheet(file);
      setCurrentId(null);
      currentIdRef.current = null;
      localStorage.removeItem(activeWorkbookKey());
      const importedTitle = snapshot.name || "Imported";
      setTitle(importedTitle);
      titleRef.current = importedTitle;
      setPendingSnapshot(snapshot);
      toast.success("Spreadsheet imported — ready to edit.");
    } catch (error) {
      toast.error(error.message || "Failed to import spreadsheet.");
    } finally {
      event.target.value = "";
    }
  }

  return (
    <>
      <PageHeader
        title="Sheets"
        description="Edit spreadsheets locally with formulas and formatting. Import/export Excel."
        actions={
          <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.tsv" hidden onChange={handleImport} />
            <input ref={imageFileRef} type="file" accept="image/*" hidden onChange={handleInsertImage} />
            <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Import
            </Button>
            <Button size="sm" variant="outline" onClick={() => imageFileRef.current?.click()}>
              <ImagePlus size={14} /> Image
            </Button>
            <Button size="sm" variant="outline" onClick={handleExport}>
              <Download size={14} /> Export XLSX
            </Button>
            <Button size="sm" variant="outline" onClick={handleExportCsv}>
              <FileSpreadsheet size={14} /> CSV
            </Button>
            <Button size="sm" onClick={() => handleSave()}>
              <Save size={14} /> Save
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
        {/* Sheet list */}
        <Card className="p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              My Sheets
            </span>
            <Button size="sm" variant="ghost" onClick={handleNew}>
              <FilePlus size={14} /> New
            </Button>
          </div>
          <div className="space-y-1 max-h-[70vh] overflow-y-auto">
            {loading ? (
              <p className="text-xs text-slate-400 p-2">Loading…</p>
            ) : sheets.length === 0 ? (
              <p className="text-xs text-slate-400 p-2">No saved spreadsheets yet.</p>
            ) : (
              sheets.map((sheet) => (
                <div
                  key={sheet.id}
                  className={`flex items-center justify-between px-2 py-1.5 rounded-lg cursor-pointer ${
                    currentId === sheet.id ? "bg-slate-100" : "hover:bg-slate-50"
                  }`}
                  onClick={() => handleOpen(sheet.id)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <TableIcon size={14} className="text-slate-400 shrink-0" />
                    <span className="text-xs text-slate-700 truncate">{sheet.title}</span>
                  </div>
                  <button
                    className="text-slate-400 hover:text-rose-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(sheet.id);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Grid */}
        <Card
          className={
            isFullscreen
              ? "fixed inset-0 z-50 rounded-none flex flex-col"
              : "p-0 overflow-hidden flex flex-col"
          }
        >
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 text-sm font-medium text-slate-900 focus:outline-none"
              placeholder="Spreadsheet title"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsFullscreen((v) => !v)}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 size={14} /> Exit
                </>
              ) : (
                <>
                  <Maximize2 size={14} /> Fullscreen
                </>
              )}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-3 py-1.5">
            <Button size="sm" variant="ghost" onClick={handleUndo} title="Undo">
              <Undo2 size={14} />
            </Button>
            <Button size="sm" variant="ghost" onClick={handleRedo} title="Redo">
              <Redo2 size={14} />
            </Button>
            <span className="mx-1 h-5 w-px bg-slate-200" />
            <Button size="sm" variant="ghost" onClick={handleAddWorksheet}>
              <Plus size={14} /> Add sheet
            </Button>
            <Button size="sm" variant="ghost" onClick={handleDeleteWorksheet}>
              <Trash2 size={14} /> Delete sheet
            </Button>
            <Button size="sm" variant="ghost" onClick={handleExportTsv}>
              TSV
            </Button>
            <span className="ml-auto text-[11px] text-slate-400">
              {saveState === "saving" ? "Saving locally…" : saveState === "failed" ? "Save failed" : "Saved locally"}
            </span>
          </div>
          <div
            className="relative"
            style={{ height: isFullscreen ? "calc(100vh - 45px)" : "calc(100vh - 230px)", minHeight: 360 }}
          >
            <div ref={containerRef} className="absolute inset-0" />
            {univerError && (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                <div>
                  <p className="text-sm font-medium text-rose-600">Spreadsheet failed to load</p>
                  <p className="mt-1 text-xs text-slate-500 break-words max-w-md">{univerError}</p>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
