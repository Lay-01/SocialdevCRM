# The Social Dev CRM

Internal CRM for **The Social Dev** agency — leads, clients, follow-ups, finance & analytics.

> ⚠️ Under active development. Supabase credentials are pending; the API boots
> without them and reports `database: "pending-credentials"` on `/api/health`,
> while the frontend falls back to seeded mock data so every screen stays usable.

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend (`client/`) | React 19 (JSX) · Vite · React Router v7 · Tailwind CSS v4 · Recharts · lucide-react |
| Backend (`server/`) | Node.js · Express · helmet · CORS |
| Database | Supabase (Postgres) via `@supabase/supabase-js` (server-side only) |

## Project Structure

```
client/   React SPA — design system in src/components/ui, screens in src/pages
server/   Express REST API — routes → controllers → services → config
```

## Development

```bash
# One command — API (:5000) + frontend (:5173) together
npm install && npm run install:all
npm run dev
```

Or manually:

```bash
# Terminal 1 — API (http://localhost:5000)
cd server
npm install
cp .env.example .env   # fill in Supabase keys when available
npm run dev

# Terminal 2 — frontend (http://localhost:5173, proxies /api → :5000)
cd client
npm install
npm run dev
```

## Tests

```bash
npm run test        # server API + financial unit tests (node --test)
npm run smoke       # live end-to-end checks vs Supabase (server must be running)
```

The API integration tests boot the real Express app on an ephemeral port. They
pass both without a database (DB-backed routes fail safely with
`503 DATABASE_NOT_CONFIGURED`) and with live Supabase credentials.
Covered: auth (valid/invalid/422), bearer-token guard, per-field zod
validation, JSON 404s, helmet headers, and the financial calculation service
(pending/profit/totals, NaN-safe).

`npm run smoke` exercises the REAL API + database end-to-end: auth guards,
lead lifecycle (create → negotiate → won → auto-client), notes, follow-up
scheduling/completion, finance/dashboard/analytics, and cleans up after itself.

## Database setup

1. Create a Supabase project and run `server/supabase/schema.sql` in the SQL editor
2. Fill `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in `server/.env`
3. `npm run seed --prefix server` (idempotent — refuses to double-seed)

## Environment Variables (`server/.env`)

| Variable | Purpose |
|---|---|
| `PORT` | API port (default 5000) |
| `CLIENT_ORIGIN` | Comma-separated CORS allow-list |
| `AUTH_EMAIL` / `AUTH_PASSWORD` | Single-owner login (dev defaults exist; strong password **required** in production) |
| `AUTH_JWT_SECRET` | JWT signing secret (**required** in production) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Server-only DB access (**never** expose to frontend or commit) |
| `SUPABASE_ANON_KEY` | Optional future client-side usage |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL` | Password-reset email delivery (optional). Without them, forgot-password still succeeds outside production — the reset code is printed to the API console; in production the request fails with `503 EMAIL_NOT_CONFIGURED` instead of pretending an email was sent |

In `NODE_ENV=production` the server refuses to boot unless `AUTH_JWT_SECRET`
and a non-default `AUTH_PASSWORD` are set.

## Build

```bash
cd client && npm run build   # outputs client/dist
cd server && npm start       # production API
```

See `PROJECT_CONTEXT.md` (single source of truth) and `IMPLEMENTATION_PLAN.md` for status.

