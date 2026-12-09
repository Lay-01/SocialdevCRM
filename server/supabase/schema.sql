-- =============================================================================
-- The Social Dev CRM — Comprehensive Master Supabase Schema
-- Idempotent script: Safely updates existing schemas & creates new tables.
-- =============================================================================

create extension if not exists "pgcrypto";

-- Option: Uncomment the line below if you want to perform a complete fresh reset:
-- drop table if exists users, password_resets, payments, expenses, follow_ups, notes, activities, projects, clients, leads cascade;

-- ----------------------------- Enumerations ---------------------------------
do $$ 
begin
  if not exists (select 1 from pg_type where typname = 'lead_status') then
    create type lead_status as enum ('new','contacted','follow_up','negotiation','won','lost');
  end if;

  if not exists (select 1 from pg_type where typname = 'lead_priority') then
    create type lead_priority as enum ('low','medium','high');
  end if;

  if not exists (select 1 from pg_type where typname = 'lost_reason') then
    create type lost_reason as enum (
      'too_expensive','budget_issue','not_interested','went_with_another_agency',
      'project_cancelled','no_response','timing_issue','other');
  end if;

  if not exists (select 1 from pg_type where typname = 'approval_status') then
    create type approval_status as enum ('pending_approval','approved','rejected');
  end if;

  if not exists (select 1 from pg_type where typname = 'project_status') then
    create type project_status as enum ('not_started','in_progress','on_hold','completed','cancelled');
  end if;

  if not exists (select 1 from pg_type where typname = 'payment_status') then
    create type payment_status as enum ('unpaid','partially_paid','fully_paid','overdue');
  end if;

  if not exists (select 1 from pg_type where typname = 'payment_method') then
    create type payment_method as enum ('upi','bank_transfer','cash','card','other');
  end if;
end $$;

-- -------------------------------- Users --------------------------------------
create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  password_hash text not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- --------------------------- Password Resets ---------------------------------
create table if not exists password_resets (
  id         uuid primary key default gen_random_uuid(),
  email      text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used       boolean not null default false,
  created_at timestamptz not null default now()
);

-- -------------------------------- Leads -------------------------------------
create table if not exists leads (
  id                uuid primary key default gen_random_uuid(),
  business_name     text not null,
  contact_person    text not null,
  phone             text not null,
  email             text,
  website           text,
  location          text,
  service           text not null default 'other',
  source            text not null default 'other',
  budget            numeric(12,2) not null default 0 check (budget >= 0),
  status            lead_status not null default 'new',
  priority          lead_priority not null default 'medium',
  next_follow_up_at timestamptz,
  lost_reason       lost_reason,
  lost_notes        text,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists leads_status_idx  on leads (status);
create index if not exists leads_created_idx on leads (created_at desc);

-- -------------------------------- Clients -----------------------------------
create table if not exists clients (
  id             uuid primary key default gen_random_uuid(),
  lead_id        uuid references leads (id) on delete set null,
  business_name  text not null,
  contact_person text not null,
  phone          text not null,
  email          text,
  website        text,
  location       text,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists clients_lead_idx on clients (lead_id);

-- ------------------------------- Projects -----------------------------------
create table if not exists projects (
  id                     uuid primary key default gen_random_uuid(),
  project_name           text not null,
  lead_id                uuid references leads (id) on delete set null,
  client_id              uuid references clients (id) on delete cascade,
  business_name          text not null,
  service                text not null default 'other',
  description            text,
  requirements           text,
  estimated_budget       numeric(12,2) not null default 0 check (estimated_budget >= 0),
  proposed_price         numeric(12,2) not null default 0 check (proposed_price >= 0),
  discount               numeric(12,2) not null default 0 check (discount >= 0),
  additional_charges     numeric(12,2) not null default 0 check (additional_charges >= 0),
  final_agreed_price     numeric(12,2) not null default 0 check (final_agreed_price >= 0),
  start_date             timestamptz,
  deadline               timestamptz,
  actual_start_date      timestamptz,
  actual_completion_date timestamptz,
  approval_status        approval_status not null default 'pending_approval',
  project_status         project_status not null default 'not_started',
  payment_status         payment_status not null default 'unpaid',
  rejection_reason       text,
  expenses               numeric(12,2) not null default 0 check (expenses >= 0),
  notes                  text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists projects_client_idx    on projects (client_id);
create index if not exists projects_approval_idx  on projects (approval_status);
create index if not exists projects_status_idx    on projects (project_status);
create index if not exists projects_payment_idx   on projects (payment_status);

-- ------------------------------- Payments -----------------------------------
create table if not exists payments (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references projects (id) on delete cascade,
  client_id      uuid references clients (id) on delete set null,
  amount         numeric(12,2) not null check (amount > 0),
  payment_date   timestamptz not null default now(),
  payment_method payment_method not null default 'upi',
  reference_id   text,
  notes          text,
  created_at     timestamptz not null default now()
);

create index if not exists payments_project_idx on payments (project_id);

-- ------------------------------- Expenses -----------------------------------
create table if not exists expenses (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references projects (id) on delete cascade,
  client_id      uuid references clients (id) on delete set null,
  category       text not null default 'general',
  description    text not null,
  amount         numeric(12,2) not null check (amount > 0),
  expense_date   timestamptz not null default now(),
  payment_method text,
  notes          text,
  created_at     timestamptz not null default now()
);

create index if not exists expenses_project_idx on expenses (project_id);

-- ------------------------------- Follow-ups ----------------------------------
create table if not exists follow_ups (
  id           uuid primary key default gen_random_uuid(),
  lead_id      uuid references leads (id) on delete cascade,
  client_id    uuid references clients (id) on delete cascade,
  project_id   uuid references projects (id) on delete cascade,
  at           timestamptz not null,
  time         text,
  method       text not null default 'call',
  notes        text not null default '',
  completed    boolean not null default false,
  status       text not null default '',
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Migrations for pre-existing follow_ups tables:
alter table follow_ups add column if not exists client_id uuid references clients (id) on delete cascade;
alter table follow_ups add column if not exists project_id uuid references projects (id) on delete cascade;
alter table follow_ups add column if not exists time text;
alter table follow_ups add column if not exists status text not null default '';
alter table follow_ups add column if not exists completed_at timestamptz;
alter table follow_ups add column if not exists updated_at timestamptz not null default now();

create index if not exists follow_ups_lead_idx    on follow_ups (lead_id);
create index if not exists follow_ups_client_idx  on follow_ups (client_id);
create index if not exists follow_ups_project_idx on follow_ups (project_id);
create index if not exists follow_ups_at_idx      on follow_ups (at);

-- ------------------------------- Notes --------------------------------------
create table if not exists notes (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid references leads (id) on delete cascade,
  client_id  uuid references clients (id) on delete cascade,
  project_id uuid references projects (id) on delete cascade,
  content    text not null,
  created_at timestamptz not null default now()
);

alter table notes add column if not exists client_id uuid references clients (id) on delete cascade;
alter table notes add column if not exists project_id uuid references projects (id) on delete cascade;

-- ------------------------------ Activities -----------------------------------
create table if not exists activities (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid references leads (id) on delete cascade,
  client_id  uuid references clients (id) on delete cascade,
  project_id uuid references projects (id) on delete cascade,
  message    text not null,
  created_at timestamptz not null default now()
);

alter table activities add column if not exists client_id uuid references clients (id) on delete cascade;
alter table activities add column if not exists project_id uuid references projects (id) on delete cascade;

-- --------------------------- updated_at triggers -----------------------------
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists leads_updated_at on leads;
create trigger leads_updated_at before update on leads for each row execute function set_updated_at();

drop trigger if exists clients_updated_at on clients;
create trigger clients_updated_at before update on clients for each row execute function set_updated_at();

drop trigger if exists projects_updated_at on projects;
create trigger projects_updated_at before update on projects for each row execute function set_updated_at();

drop trigger if exists follow_ups_updated_at on follow_ups;
create trigger follow_ups_updated_at before update on follow_ups for each row execute function set_updated_at();

-- =============================================================================
-- Team & User Management (single-owner, multi-user workspace)
-- Idempotent: safe to re-run. Adds workspace scoping + roles + permissions.
-- =============================================================================

-- -------------------------------- Workspaces --------------------------------
create table if not exists workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'The Social Dev',
  owner_email text not null,
  created_at  timestamptz not null default now()
);

-- --------------------------------- Users ------------------------------------
-- Existing table stores the owner + employee accounts. `password_hash` now holds
-- a scrypt hash (never plaintext). `role` is 'owner' | 'employee'.
alter table users add column if not exists name         text;
alter table users add column if not exists role         text not null default 'employee';
alter table users add column if not exists is_active    boolean not null default true;
alter table users add column if not exists tags         text;
alter table users add column if not exists workspace_id uuid references workspaces (id) on delete cascade;
alter table users add column if not exists updated_at   timestamptz not null default now();

create index if not exists users_workspace_idx on users (workspace_id);
create index if not exists users_email_idx     on users (email);

-- ----------------------------- User Permissions ------------------------------
-- One row per (user, module). level ∈ ('read','edit','full').
create table if not exists user_permissions (
  user_id uuid not null references users (id) on delete cascade,
  module  text not null,
  level   text not null default 'read',
  primary key (user_id, module)
);

create index if not exists user_permissions_user_idx on user_permissions (user_id);

-- --------------------------- updated_at trigger (users) ----------------------
drop trigger if exists users_updated_at on users;
create trigger users_updated_at before update on users for each row execute function set_updated_at();

-- ------------------------ Login Attempt Tracking ----------------------------
-- Persistent, atomic brute-force protection. Tracks failed attempts per
-- account (email) and per IP address, with progressive lockout levels.
-- All access goes through the Express API; Supabase Auth is not used.
create table if not exists login_attempts (
  id            uuid primary key default gen_random_uuid(),
  identifier    text not null,
  kind          text not null,      -- 'account' | 'ip'
  failed_count  integer not null default 0,
  lockout_until timestamptz,
  lockout_level integer not null default 0,
  last_attempt  timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (identifier, kind)
);

create index if not exists login_attempts_identifier_idx on login_attempts (identifier, kind);
create index if not exists login_attempts_lockout_idx on login_attempts (lockout_until);

-- ------------------------------ User Sessions -------------------------------
-- Persistent server-side sessions (one row per login, keyed by the JWT `sid`).
-- Idle expiry: last_activity_at older than SESSION_TTL_MINUTES (default 40m).
-- Absolute expiry: expires_at (default SESSION_ABSOLUTE_HOURS = 12h from login).
-- Revocation (logout, password reset/change, deactivation, delete) sets revoked_at.
create table if not exists user_sessions (
  sid              text primary key,
  user_id          text not null,
  workspace_id     uuid references workspaces (id) on delete cascade,
  created_at       timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  expires_at       timestamptz not null,
  revoked_at       timestamptz
);

create index if not exists user_sessions_user_idx on user_sessions (user_id);
create index if not exists user_sessions_activity_idx on user_sessions (last_activity_at);
