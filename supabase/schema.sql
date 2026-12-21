-- RightModel (by Meterline) — Supabase Postgres Schema
-- Run this in Supabase SQL Editor after creating your project.

create table if not exists public.reports (
  id text primary key,
  created_at timestamptz not null default now(),
  -- Private lead fields (never returned by public report queries)
  email text,
  company_name text,
  role text,
  monthly_spend_band text,
  wants_price_alerts boolean not null default false,
  wants_call boolean not null default false,
  -- Denormalized metrics for quick lead qualification & CRM exports
  current_monthly_usd numeric(12, 2) not null default 0,
  monthly_savings_usd numeric(12, 2) not null default 0,
  -- Public audit payload
  workload_json jsonb not null,
  audit_json jsonb not null
);

create index if not exists reports_created_at_idx on public.reports (created_at desc);
create index if not exists reports_high_savings_idx on public.reports (monthly_savings_usd desc);

-- Enable Row Level Security: block all anon/public direct table access.
-- All reads/writes go through Next.js server routes using SUPABASE_SERVICE_ROLE_KEY,
-- which explicitly selects only public columns for /r/[id].
alter table public.reports enable row level security;
