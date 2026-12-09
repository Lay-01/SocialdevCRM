/**
 * Spreadsheet import/export helpers.
 *
 * Univer owns the live workbook and keeps the full workbook snapshot locally.
 * SheetJS is used only at the file boundary, so XLSX/CSV processing never
 * sends workbook contents to the CRM backend.
 */
import * as XLSX from "xlsx";

const DEFAULT_ROWS = 100;
const DEFAULT_COLS = 26;

export function createBlankWorkbook(title = "Untitled") {
  const sheetId = "sheet-1";
  return {
    id: `wb_${Date.now()}`,
    name: title,
    locale: "enUS",
    sheetOrder: [sheetId],
    sheets: { [sheetId]: createBlankSheet(sheetId, "Sheet1") },
    styles: {},
    resources: [],
    appVersion: "1.0.0",
  };
}

function createBlankSheet(id, name) {
  return {
    id,
    name,
    tabColor: "",
    hidden: 0,
    freeze: {
      xSplit: 0,
      ySplit: 0,
      startRow: -1,
      startColumn: -1,
    },
    cellData: {},
    rowData: {},
    columnData: {},
    mergeData: [],
    rowCount: DEFAULT_ROWS,
    columnCount: DEFAULT_COLS,
    zoomRatio: 1,
    scrollTop: 0,
    scrollLeft: 0,
    defaultColumnWidth: 88,
    defaultRowHeight: 20,
    rowHeader: { width: 46, hidden: 0 },
    columnHeader: { height: 20, hidden: 0 },
    showGridlines: 1,
    rightToLeft: 0,
  };
}

/**
 * Normalize snapshots from this app and older local records before passing
 * them to Univer. Univer 0.25 expects workbook resources to be an array and
 * expects a complete worksheet view configuration.
 */
export function normalizeWorkbookSnapshot(snapshot, title = "Untitled") {
  const fallback = createBlankWorkbook(snapshot?.name || title);
  if (!snapshot || typeof snapshot !== "object") return fallback;

  const sheetOrder = Array.isArray(snapshot.sheetOrder) && snapshot.sheetOrder.length
    ? snapshot.sheetOrder
    : fallback.sheetOrder;
  const sourceSheets = snapshot.sheets && typeof snapshot.sheets === "object" ? snapshot.sheets : {};
  const sheets = Object.fromEntries(
    sheetOrder.map((sheetId, index) => {
      const source = sourceSheets[sheetId] || {};
      const base = createBlankSheet(sheetId, source.name || `Sheet${index + 1}`);
      return [sheetId, {
        ...base,
        ...source,
        id: sheetId,
        name: source.name || base.name,
        freeze: { ...base.freeze, ...(source.freeze || {}) },
        rowHeader: { ...base.rowHeader, ...(source.rowHeader || {}) },
        columnHeader: { ...base.columnHeader, ...(source.columnHeader || {}) },
        cellData: source.cellData && typeof source.cellData === "object" ? source.cellData : {},
        rowData: source.rowData && typeof source.rowData === "object" ? source.rowData : {},
        columnData: source.columnData && typeof source.columnData === "object" ? source.columnData : {},
        mergeData: Array.isArray(source.mergeData) ? source.mergeData : [],
      }];
    })
  );

  return {
    ...fallback,
    ...snapshot,
    id: typeof snapshot.id === "string" && snapshot.id ? snapshot.id : fallback.id,
    name: typeof snapshot.name === "string" && snapshot.name ? snapshot.name : fallback.name,
    styles: snapshot.styles && typeof snapshot.styles === "object" && !Array.isArray(snapshot.styles)
      ? snapshot.styles
      : {},
    resources: Array.isArray(snapshot.resources) ? snapshot.resources : [],
    sheetOrder,
    sheets,
  };
}

export function workbookToMatrix(workbook, sheetId = workbook?.sheetOrder?.[0]) {
  const sheet = sheetId ? workbook?.sheets?.[sheetId] : null;
  if (!sheet) return [];
  const cellData = sheet.cellData || {};
  let maxRow = -1;
  let maxCol = -1;
  for (const [row, columns] of Object.entries(cellData)) {
    for (const col of Object.keys(columns || {})) {
      maxRow = Math.max(maxRow, Number(row));
      maxCol = Math.max(maxCol, Number(col));
    }
  }
  if (maxRow < 0 || maxCol < 0) return [];
  return Array.from({ length: maxRow + 1 }, (_, row) =>
    Array.from({ length: maxCol + 1 }, (_, col) => cellData[row]?.[col]?.v ?? "")
  );
}

export function matrixToWorkbook(matrix, title = "Untitled") {
  const wb = createBlankWorkbook(title);
  const sheetId = wb.sheetOrder[0];
  wb.sheets[sheetId] = matrixToSheet(matrix, sheetId, "Sheet1");
  return wb;
}

function matrixToSheet(matrix, id, name) {
  const sheet = createBlankSheet(id, name);
  const cellData = {};
  (matrix || []).forEach((row, rowIndex) => {
    (row || []).forEach((value, columnIndex) => {
      if (value === "" || value === null || value === undefined) return;
      if (!cellData[rowIndex]) cellData[rowIndex] = {};
      cellData[rowIndex][columnIndex] = { v: normalizeCellValue(value) };
    });
  });
  sheet.cellData = cellData;
  sheet.rowCount = Math.max(DEFAULT_ROWS, (matrix || []).length + 5);
  sheet.columnCount = Math.max(
    DEFAULT_COLS,
    (matrix || []).reduce((max, row) => Math.max(max, row?.length || 0), 0) + 2
  );
  return sheet;
}

export function buildXlsxBlob(workbook, _title = "Sheet") {
  const output = XLSX.utils.book_new();
  (workbook?.sheetOrder || []).forEach((sheetId, index) => {
    const snapshot = workbook.sheets?.[sheetId];
    if (!snapshot) return;
    XLSX.utils.book_append_sheet(
      output,
      snapshotToXlsxSheet(snapshot, workbook),
      safeSheetName(snapshot.name || `Sheet${index + 1}`, index)
    );
  });
  if (!output.SheetNames.length) XLSX.utils.book_append_sheet(output, XLSX.utils.aoa_to_sheet([[""]]), "Sheet1");
  const data = XLSX.write(output, { bookType: "xlsx", type: "array", cellStyles: true, bookSST: false });
  return new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export function exportXlsx(workbook, title = "Sheet") {
  downloadBlob(buildXlsxBlob(workbook, title), `${safeName(title)}.xlsx`);
}

export function exportCsv(workbook, title = "Sheet", sheetId = workbook?.sheetOrder?.[0]) {
  const snapshot = workbook?.sheets?.[sheetId];
  const ws = snapshot ? snapshotToXlsxSheet(snapshot, workbook) : XLSX.utils.aoa_to_sheet([[""]]);
  downloadBlob(new Blob([XLSX.utils.sheet_to_csv(ws, { blankrows: true })], { type: "text/csv;charset=utf-8" }), `${safeName(title)}.csv`);
}

export function exportTsv(workbook, title = "Sheet", sheetId = workbook?.sheetOrder?.[0]) {
  const snapshot = workbook?.sheets?.[sheetId];
  const ws = snapshot ? snapshotToXlsxSheet(snapshot, workbook) : XLSX.utils.aoa_to_sheet([[""]]);
  downloadBlob(new Blob([XLSX.utils.sheet_to_txt(ws, { blankrows: true })], { type: "text/tab-separated-values;charset=utf-8" }), `${safeName(title)}.tsv`);
}

export async function importSpreadsheet(file) {
  const arrayBuffer = await file.arrayBuffer();
  const source = XLSX.read(arrayBuffer, {
    type: "array",
    cellFormula: true,
    cellNF: true,
    cellStyles: true,
    cellDates: true,
    raw: true,
  });
  const title = file.name?.replace(/\.[^.]+$/, "") || "Imported";
  const output = { ...createBlankWorkbook(title), id: `wb_${Date.now()}`, name: title, sheetOrder: [], sheets: {} };

  source.SheetNames.forEach((sheetName, index) => {
    const id = `sheet-${index + 1}-${slug(sheetName)}`;
    output.sheetOrder.push(id);
    output.sheets[id] = xlsxSheetToSnapshot(source.Sheets[sheetName], id, sheetName);
  });

  if (!output.sheetOrder.length) {
    output.sheetOrder.push("sheet-1");
    output.sheets["sheet-1"] = createBlankSheet("sheet-1", "Sheet1");
  }
  return output;
}

function snapshotToXlsxSheet(snapshot, workbook) {
  const ws = {};
  const cellData = snapshot.cellData || {};
  let maxRow = -1;
  let maxCol = -1;
  Object.entries(cellData).forEach(([rowKey, columns]) => {
    const row = Number(rowKey);
    Object.entries(columns || {}).forEach(([colKey, cell]) => {
      const col = Number(colKey);
      maxRow = Math.max(maxRow, row);
      maxCol = Math.max(maxCol, col);
      if (!cell) return;
      const output = { v: normalizeCellValue(cell.v) };
      if (cell.f) output.f = String(cell.f).replace(/^=/, "");
      const style = resolveCellStyle(cell, workbook);
      if (style?.n?.pattern) output.z = style.n.pattern;
      ws[XLSX.utils.encode_cell({ r: row, c: col })] = output;
    });
  });
  ws["!ref"] = `A1:${XLSX.utils.encode_cell({ r: Math.max(maxRow, 0), c: Math.max(maxCol, 0) })}`;
  if (snapshot.mergeData?.length) ws["!merges"] = snapshot.mergeData.map(toSheetJsRange);
  if (snapshot.columnData) ws["!cols"] = toColumnWidths(snapshot.columnData);
  if (snapshot.rowData) ws["!rows"] = toRowHeights(snapshot.rowData);
  return ws;
}

function xlsxSheetToSnapshot(source, id, name) {
  const sheet = createBlankSheet(id, name);
  const range = source["!ref"]
    ? XLSX.utils.decode_range(source["!ref"])
    : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };
  const cellData = {};

  for (let row = range.s.r; row <= range.e.r; row += 1) {
    for (let col = range.s.c; col <= range.e.c; col += 1) {
      const cell = source[XLSX.utils.encode_cell({ r: row, c: col })];
      if (!cell) continue;
      const target = {};
      const value = normalizeCellValue(cell.v ?? cell.w ?? "");
      if (value !== "" && value !== null && value !== undefined) target.v = value;
      if (cell.f) target.f = `=${cell.f}`;
      if (cell.z) target.custom = { numberFormat: cell.z };
      if (!Object.keys(target).length) continue;
      if (!cellData[row]) cellData[row] = {};
      cellData[row][col] = target;
    }
  }
  sheet.cellData = cellData;
  sheet.mergeData = (source["!merges"] || []).map(fromSheetJsRange);
  sheet.columnData = fromColumnWidths(source["!cols"]);
  sheet.rowData = fromRowHeights(source["!rows"]);
  sheet.rowCount = Math.max(DEFAULT_ROWS, range.e.r + 5);
  sheet.columnCount = Math.max(DEFAULT_COLS, range.e.c + 3);
  return sheet;
}

function resolveCellStyle(cell, workbook) {
  if (!cell?.s) return null;
  if (typeof cell.s === "object") return cell.s;
  return workbook?.styles?.[cell.s] || null;
}

function toSheetJsRange(range) {
  return { s: { r: range.startRow, c: range.startColumn }, e: { r: range.endRow, c: range.endColumn } };
}

function fromSheetJsRange(range) {
  return { startRow: range.s.r, startColumn: range.s.c, endRow: range.e.r, endColumn: range.e.c };
}

function toColumnWidths(columns) {
  const output = [];
  Object.entries(columns).forEach(([index, column]) => {
    if (column) output[Number(index)] = { wpx: Number(column.w || 88) };
  });
  return output;
}

function fromColumnWidths(columns = []) {
  return columns.reduce((output, column, index) => {
    if (column?.wpx || column?.wch) output[index] = { w: Number(column.wpx || column.wch * 7) };
    return output;
  }, {});
}

function toRowHeights(rows) {
  const output = [];
  Object.entries(rows).forEach(([index, row]) => {
    if (row?.h) output[Number(index)] = { h: Number(row.h) };
  });
  return output;
}

function fromRowHeights(rows = []) {
  return rows.reduce((output, row, index) => {
    if (row?.hpx || row?.hpt) output[index] = { h: Number(row.hpx || row.hpt * 1.333) };
    return output;
  }, {});
}

function normalizeCellValue(value) {
  if (value instanceof Date) return value.toISOString();
  if (["number", "boolean", "string"].includes(typeof value)) return value;
  return value == null ? "" : String(value);
}

function safeSheetName(name, index = 0) {
  const clean = String(name || `Sheet${index + 1}`).replace(/[\\/?*:[\]]/g, " ").trim();
  return (clean || `Sheet${index + 1}`).slice(0, 31);
}

function slug(value) {
  return String(value || "sheet").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sheet";
}

function safeName(name) {
  return (name || "sheet").replace(/[^\w\d\- ]+/g, "").trim() || "sheet";
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
