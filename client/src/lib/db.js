/**
 * Local-only persistence for the Documents & Sheets module.
 * Uses IndexedDB (via Dexie). Nothing here is ever sent to the CRM server —
 * all drafts and workbooks stay on the user's browser/device.
 *
 * Records are scoped to the current identity (workspace + user, or the demo
 * sandbox). A record created by one user/workspace is invisible and
 * immutable to every other identity on the same browser: list/get filter by
 * scope, save never overwrites a foreign record, and delete is scope-checked.
 */
import Dexie from "dexie";
import { getStoredUser, isDemoMode } from "@/services/api";

export const db = new Dexie("tsd_office");

db.version(1).stores({
  documents: "id, title, updatedAt",
  sheets: "id, title, updatedAt",
});

db.version(2)
  .stores({
    documents: "id, title, updatedAt, scopeKey",
    sheets: "id, title, updatedAt, scopeKey",
  })
  .upgrade(async (tx) => {
    // Legacy (v1) records have no owner. Assign them to the identity that
    // first opens the DB after upgrade so they are not silently orphaned,
    // instead of becoming visible to everyone.
    const scopeKey = currentScopeKey();
    await tx.table("documents").toCollection().modify((doc) => {
      doc.scopeKey = doc.scopeKey || scopeKey;
    });
    await tx.table("sheets").toCollection().modify((sheet) => {
      sheet.scopeKey = sheet.scopeKey || scopeKey;
    });
  });

/** Scope key for the current identity. Demo data is fully separate. */
export function currentScopeKey() {
  if (isDemoMode()) return "demo";
  const user = getStoredUser();
  const workspace = user?.workspaceId ?? user?.workspace_id ?? "default";
  const uid = user?.id ?? user?.email ?? "anon";
  return `w:${workspace}:u:${uid}`;
}

function visibleToCurrentScope(record) {
  return Boolean(record) && record.scopeKey === currentScopeKey();
}

/** Generate a stable id for a new record. */
export function newId() {
  return `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/* ------------------------------- Documents ------------------------------ */

export async function listDocuments() {
  const scopeKey = currentScopeKey();
  const rows = await db.documents.where("scopeKey").equals(scopeKey).sortBy("updatedAt");
  return rows.reverse();
}

export async function getDocument(id) {
  const record = await db.documents.get(id);
  return visibleToCurrentScope(record) ? record : undefined;
}

export async function saveDocument(record) {
  const scopeKey = currentScopeKey();
  let id = record.id || newId();
  if (record.id) {
    const existing = await db.documents.get(record.id);
    if (existing && existing.scopeKey !== scopeKey) {
      // Never overwrite another identity's record — save as a new record.
      id = newId();
    }
  }
  const now = new Date().toISOString();
  const payload = {
    ...record,
    id,
    scopeKey,
    updatedAt: now,
    createdAt: record.createdAt || now,
  };
  await db.documents.put(payload);
  return payload;
}

export async function deleteDocument(id) {
  const existing = await db.documents.get(id);
  if (!visibleToCurrentScope(existing)) return 0;
  return db.documents.delete(id);
}

/* -------------------------------- Sheets -------------------------------- */

export async function listSheets() {
  const scopeKey = currentScopeKey();
  const rows = await db.sheets.where("scopeKey").equals(scopeKey).sortBy("updatedAt");
  return rows.reverse();
}

export async function getSheet(id) {
  const record = await db.sheets.get(id);
  return visibleToCurrentScope(record) ? record : undefined;
}

export async function saveSheet(record) {
  const scopeKey = currentScopeKey();
  let id = record.id || newId();
  if (record.id) {
    const existing = await db.sheets.get(record.id);
    if (existing && existing.scopeKey !== scopeKey) {
      id = newId();
    }
  }
  const now = new Date().toISOString();
  const payload = {
    ...record,
    id,
    scopeKey,
    updatedAt: now,
    createdAt: record.createdAt || now,
  };
  await db.sheets.put(payload);
  return payload;
}

export async function deleteSheet(id) {
  const existing = await db.sheets.get(id);
  if (!visibleToCurrentScope(existing)) return 0;
  return db.sheets.delete(id);
}
