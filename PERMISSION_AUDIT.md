# Permission & Access Control Audit — Handoff Document

**Date:** 2026-12-09
**Status:** Audit complete. **No remediation applied yet** — all findings below refer to current code on disk.
**Audience:** Implementing agent. This document is the single source of truth for the permission-bypass investigation; read it fully before changing code.

---

## 1. Reported Symptom

A user granted **Full Access** to *Leads* and *Follow-ups* only (no Office permission) can view locked content inside the **Office** module.

Related symptoms in the same area:

- Granting a user Read / Edit / Full on a module sometimes leaves that content locked in the UI.
- Permission changes made by the owner do not always take effect in the employee's already-open session in real time.

---

## 2. Logic Trace (how permission evaluation actually flows)

**Legitimate state for the reported user:** `role: "employee"`, `permissions: { leads: "full", follow_ups: "full" }`, `office: undefined`.

### Server side — correct

- `requireAuth` reloads role + permissions from the DB on **every** request (JWT only proves identity): `server/src/middleware/auth.js:83-84`, backed by `server/src/services/permission.service.js:37-55`.
- `requirePermission("leads", …)` and `requirePermission("follow_ups", …)` pass/fail per module key, independent of each other: `server/src/routes/leads.routes.js:15-48`, `server/src/routes/followups.routes.js:12-34`.
- Leads/Follow-ups "full" is scoped to those module keys only — by design it grants nothing else.
- **There is no server route for Office at all** (`server/src/routes/index.js:26-38`). Office data never reaches the server (see below).

### Client side — where Office is actually decided

| Step | Location | Behaviour for this employee |
|---|---|---|
| Sidebar `hasAccess` | `client/src/components/layout/Sidebar.jsx:154`, `:33` | Calls hook `can(user, item.moduleKey, "read")` — wrong signature (see §3.4). Resolves `permissions[userObject]` → `undefined` → **false**, Office shown "Locked" |
| Direct `/office` | `client/src/App.jsx:37-43,70` | `RequirePermission` calls the hook correctly: `can("office", "read")`. If the snapshot is a true employee with no `office` row → redirect to `/dashboard`. **Bypass point A** |
| Exported `can()` | `client/src/lib/permissions.js:44` | `if (user.role === "owner" \|\| user.isOwner) return true;` executes **before** the per-module lookup at line 45. Any snapshot carrying `isOwner: true` unlocks every module |
| Direct `/sheets` | `client/src/App.jsx:69` | **Bypass point B (unconditional):** the route has *no* `RequirePermission` at all; `client/src/pages/Sheets.jsx:44` imports the local DB directly with no permission check anywhere in the page |
| Office data layer | `client/src/lib/db.js:2-13`, `client/src/pages/Office.jsx:50` | Dexie/IndexedDB database `tsd_office`, stores `documents`/`sheets` keyed only by `id, title, updatedAt` — **no user/workspace scoping**. Whatever identity can render the route reads every record ever created in that browser |

### Bypass point A preconditions (how `isOwner` gets contaminated)

- Identity is a localStorage snapshot loaded at module init: `client/src/lib/identity.js:14`.
- `hydrateIdentity` **fails open** — on any `/team/me` error it keeps the stored identity untouched: `identity.js:49-51`. (This is also why permission changes fail to sync in real time when `/team/me` errors, e.g. 502 from an unresolvable `SUPABASE_URL`.)
- A *successful* hydrate does correct the snapshot, because `/team/me` returns a server-derived `isOwner: user.role === "owner"`: `server/src/controllers/team.controller.js:13`.
- Demo mode writes `{ role: "owner", isOwner: true }` into the **live** user key: `client/src/services/api.js:84` (`enterDemo`), and `hydrateIdentity` refuses to refresh in demo mode (`identity.js:45`).
- Static code cannot prove which precondition the reporter's browser held. **To confirm on the affected machine:** inspect `localStorage["tsd_crm_user"]` in the employee's browser and the `/team/me` response's `permissions.office`. Bypass point B requires no precondition at all.

---

## 3. Vulnerability Assessment

### 3.1 Critical — Office data has no server enforcement surface

Documents/Sheets are local-only by design (`client/src/lib/db.js:2-5`: "Nothing here is ever sent to the CRM server"). The `office` permission module gates only a React route; the underlying data is a browser-global IndexedDB store shared by owner, employees, demo, and mock sessions on that device. Anyone who can reach the Office UI in that browser reads all of it.

### 3.2 High — `/sheets` is entirely outside the RBAC matrix

- No route guard: `client/src/App.jsx:69`.
- No page-level check: `client/src/pages/Sheets.jsx` has no permission logic.
- `sheets` is not even a key in `MODULES`: `client/src/lib/permissions.js:10-24`.
- Any token-bearing session — including a demo session (`demo_session` token, `api.js:82`) — gets full read/write/delete on all local spreadsheets.

### 3.3 High — client trusts a mutable identity snapshot

The owner short-circuit is safe server-side (role reloaded from DB per request, JWT signed) and unsafe client-side (role/`isOwner` read from localStorage, fail-open on refresh failure). Same code pattern, opposite trust properties: `client/src/lib/permissions.js:44` vs `server/src/middleware/permission.js:26`.

### 3.4 Medium — dual-signature `can()` bug (explains the "granted but locked" symptom)

- Module exports `can(user, moduleKey, action)`: `client/src/lib/permissions.js:42`.
- Hook returns a *different* `can(moduleKey, action)`: `permissions.js:59`.
- Call sites mix the two signatures, passing `user` as the module key:
  - `client/src/components/layout/Sidebar.jsx:33,154`
  - `client/src/pages/Leads.jsx:123,192,208`
  - `client/src/pages/FollowUps.jsx:237,419,426,444`
- Effect for a genuine employee: arguments shift, lookup becomes `permissions[userObject]` → `undefined` → `false` **regardless of granted level**. For owner/`isOwner`, the line-44 short-circuit returns `true`, masking the bug entirely — which is why owner-side testing never reproduces it.

### 3.5 Medium — incoherent module granularity

`office` is a container UI over `documents` (separately permissioned, `App.jsx:68`) and `sheets` (unpermissioned). Granting/revoking "Office" does not coherently cover its contents: a user with `documents` permission but no `office` permission still reaches the same IndexedDB documents the Office page lists (`Office.jsx:50`).

### 3.6 Medium — unguarded server aggregate

`GET /dashboard/metrics` has no `requirePermission` (`server/src/routes/crm.routes.js:22`); any authenticated employee receives finance-inclusive dashboard aggregates.

### 3.7 Correction — the "No Access" dropdown is NOT the bug

An earlier hypothesis blamed `Select.jsx`'s disabled placeholder option (`client/src/components/ui/Select.jsx:39-43`). That path is **not** triggered by the permission grid: `PermissionGrid` passes "No Access" as a normal option (`{ value: "", label: "No Access" }`, `client/src/components/settings/TeamManagement.jsx:70-76`) with no `placeholder` prop. Save filters out `""` levels (`TeamManagement.jsx:163-165,196-198`), and the server deletes all permission rows then re-inserts only valid levels (`server/src/services/user.service.js:263-279`; sanitizer at `:41-49`). So "No Access" persists correctly as *row absence*, which `getPermissions` correctly omits. Do not spend implementation time on `Select.jsx` for this issue.

---

## 4. Remediation Plan (in priority order)

### P0 — close the bypass paths

1. **Guard `/sheets`**: wrap the route in `RequirePermission` (`client/src/App.jsx:69`) using module `office`, or introduce a real `sheets` module key in `MODULES` (both client `permissions.js` and server `config/modules.js`) with a migration consideration for existing rows.
2. **Guard every module route** in `App.jsx:57-74` with `RequirePermission`, not just `/documents` and `/office`. Make the guard fail-closed with a loading state until identity hydration completes (currently a null/stale snapshot can misdirect).
3. **Unify the `can()` signature**: pick the hook's `can(moduleKey, action)` as canonical, fix all `can(user, …)` call sites (§3.4), and add tests:
   - employee `{ leads: "full" }` → `can("leads","write") === true`, `can("office","read") === false`
   - employee `{}` → all false
   - owner → all true
4. **Remove `isOwner` from client-side authorization**: `can()` and `isOwner()` in `client/src/lib/permissions.js:44,50` must derive owner solely from server-returned `role`. On hydration failure, fail closed (drop to employee / no permissions) instead of keeping the stored snapshot (`client/src/lib/identity.js:49-51`).
5. **Isolate demo identity**: store the demo user under a separate key (e.g. `tsd_demo_user`), never the live `tsd_crm_user`; route demo enter/exit through `setIdentity` in `identity.js` so reactive subscribers stay consistent. `exitDemo` already clears the live key via `clearToken` (`api.js:90-98,33-41`) — the risk is contamination *while in* demo mode and the un-emitted snapshot divergence (`enterDemo` calls `setStoredUser` directly, bypassing `setIdentity`/`emit`).

### P0 — fix the data layer

6. Scope IndexedDB records by `workspaceId` + owner user id (Dexie v2 migration; filter in all list/get functions in `client/src/lib/db.js`), **or** move Office documents/sheets behind server routes gated by `requirePermission("office", …)`. Until one of these lands, document the threat model plainly: *Office data on a shared browser is shared with every identity that uses that browser.*

### P1 — server hardening

7. Add `requirePermission` to `GET /dashboard/metrics` (`server/src/routes/crm.routes.js:22`); audit the assistant routes (`server/src/routes/assistant.routes.js`) the same way.
8. Keep the per-request DB reload in `requireAuth` — that part of the design is sound. Do not weaken it.

### Explicitly out of scope / do not "fix"

- `Select.jsx` disabled placeholder (§3.7) — not the cause of the "No Access" problem.
- Server-side `sanitizePermissions` filtering of `""` — correct as row-absence semantics given delete-then-insert in `updateUser`.

---

## 5. Session Timeout — Current State and Target Design

### What exists today

- Client: 40 min idle, 2 min warning, 5 min keepalive ping — `client/src/lib/session-timeout.js:15-17`.
- Server: env-driven TTL (`SESSION_TTL_MINUTES`, default 40; `SESSION_WARNING_MINUTES`, default 2) in `server/src/config/env.js`; in-memory activity `Map` in `server/src/services/session-timeout.service.js`; middleware mounted after `requireAuth` at `server/src/routes/index.js:28`; keepalive endpoint records activity at `server/src/controllers/auth.controller.js:112-119`.

### Defects found

1. **Server timer never fires for an open tab.** The middleware records activity on *every* authenticated request (`server/src/middleware/session-timeout.js:27`), including AppShell's 15-second `/team/me` poll (`client/src/components/layout/AppShell.jsx:69`) and the client's unconditional 5-minute keepalive ping (`client/src/lib/session-timeout.js:60-71,126`). This directly contradicts the service's own comment that background requests must not reset the timer (`session-timeout.service.js:10-12`). An idle-but-open tab therefore never expires server-side.
2. **Fail-open cold start.** No activity record → session allowed (`session-timeout.service.js:30`). The in-memory `Map` also resets on server restart (granting every session a fresh window), is keyed per-user rather than per-session/device, and entries are never revoked on logout.
3. **Warning is dead code.** `initSessionTimeout(onExpire, onWarning)` is always invoked with no callbacks (`client/src/pages/Login.jsx:86`, `AppShell.jsx:46`), so `warningListeners` is never populated and no warning UI can appear.
4. **Lifecycle bugs:**
   - Init called from both Login and AppShell with no already-started guard → duplicate listeners/timers (`client/src/lib/session-timeout.js:86-150`).
   - `destroySessionTimeout()` broadcast-expires **all tabs** on shell unmount (`:196-199`, wired at `AppShell.jsx:48-50`).
   - Storage-event fallback dispatches a synthetic `StorageEvent` on its own window instead of `localStorage.setItem`, so other tabs never receive it (`:177-184`). (BroadcastChannel path works.)
   - Focus validation expires the session on *any* non-OK response, including transient 502s (`:131-144`).
5. **Config drift.** Client TTLs are hardcoded (`client/src/lib/session-timeout.js:15-16`) and ignore the server env values.
6. **Token/session mismatch.** JWT TTL is 24 h (`env.auth.tokenTtlSeconds`, used at `auth.controller.js:56`) while idle timeout is 40 min; the in-memory map is the only idle gate and it is fail-open and restart-fragile. Demo/mock tokens never reach the server timeout at all.

### Target design specification

1. **Single source of config:** server exposes `{ idleTtlMinutes, warningMinutes }` (e.g. via `/team/me` or a session-policy field); the client consumes it. Server env remains authoritative.
2. **Activity recording only from genuine activity:** remove `recordActivity` from the middleware (it becomes a read-only check). The client sends `POST /auth/keepalive` only when real activity events (mouse/keyboard/scroll/touch) occurred since the last ping, throttled to ~30 s.
3. **Persisted per-session state:** replace the in-memory `Map` with DB/Redis session rows keyed by a `sid` claim in the JWT: `sessions(sid, user_id, last_activity_at, created_at, revoked_at)`. Fail **closed** when no row exists (beyond a just-created grace period). Revoke on logout, password reset, and account deactivation.
4. **Token lifetime aligned with idle policy:** JWT TTL ≤ idle TTL, with refresh/rotation on keepalive inside the window, plus an absolute maximum lifetime (e.g. 12–24 h) regardless of activity.
5. **Client lifecycle fixes:** module-level `started` guard; idempotent destroy that does **not** broadcast expiry; warning modal subscribed once in AppShell via `initSessionTimeout(null, onWarning)`; cross-tab sync via BroadcastChannel plus a real `localStorage.setItem` fallback; focus validation expires only on 401.
6. **Tests (fake timers):** idle expiry while `/team/me` polling continues; fail-closed after server restart; warning shown then extended by "Stay Signed In"; multi-tab simultaneous expiry.

---

## 6. Root-Cause Summary (one paragraph)

Leads/Follow-ups "full" never granted Office anything server-side — the module keys are independent and correctly enforced there. The leak is entirely in the client/local layer that exclusively governs Office: its data lives in an unscoped browser IndexedDB, its Sheets sub-route (`/sheets`) has no permission gate whatsoever, and its Office page gate evaluates a localStorage identity snapshot in which a stale or demo-contaminated `isOwner: true` short-circuits the per-module check at `permissions.js:44` before `office` is ever looked up. Any one of — direct `/sheets` navigation, demo mode on the same browser, or a contaminated stored identity surviving a failed `/team/me` hydration — exposes the full local Office contents to an employee whose actual permissions end at Leads and Follow-ups.

---

## 7. Suggested Implementation Order for the Next Agent

1. P0 #3 `can()` signature unification + tests (small, unblocks correct UI behaviour for granted users). — *Verify: employee with Leads full sees enabled Add Lead / Schedule buttons; Office still locked.*
2. P0 #1 + #2 route guards for `/sheets` and all module routes. — *Verify: employee with leads/follow_ups only is redirected from `/office`, `/sheets`, `/documents`, `/finance`, `/analytics`.*
3. P0 #4 + #5 fail-closed hydration and demo identity isolation. — *Verify: with `/team/me` failing, a previously-owner browser shows no module access for an employee login; demo mode does not alter the live identity.*
4. P0 #6 IndexedDB scoping (or server-backed Office data). — *Verify: two different users on the same browser cannot see each other's documents/sheets.*
5. §5 session-timeout rework (server recording point, persisted sessions, warning UI). — *Verify with fake-timer tests listed in §5.6.*
6. P1 #7 `/dashboard/metrics` guard. — *Verify: employee without finance permission receives 403.*

**Known environment blocker (unrelated to the above, still open):** `SUPABASE_URL` in `server/.env` was previously found unresolvable (`ENOTFOUND`), which makes `/team/me` fail and directly feeds the fail-open hydration path in §2. Confirm the live Supabase URL resolves and that `server/supabase/schema.sql` has been applied to the live project before end-to-end verification.
