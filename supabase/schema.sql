-- African AI Governance Tracker: public, read-only data.
-- Shares a Supabase project with the Fellowship Filter, so every object here
-- is prefixed governance_ and touches nothing else.
-- Run once in the Supabase SQL editor of the tracker's own project
-- (the shared public-tools project, never Praxium). Safe to re-run.

create table if not exists public.governance_entries (
  id                text primary key check (id ~ '^[a-z]{2}-[a-z0-9-]+$'),
  country           text not null check (country in ('GH','KE','NG','ZA')),
  kind              text not null check (kind in ('law','bill','regulation','guidance','strategy','report','regulator')),
  title             text not null,
  topics            text[] not null,
  status            text not null check (status in ('in_force','adopted','published','consultation','consultation_closed','draft','bill_pending','stalled','under_development','withdrawn','active')),
  date_text         text check (date_text ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  date_label        text,
  issuer            text not null,
  regulator_id      text references public.governance_entries(id) deferrable initially deferred,
  summary           text not null,
  finance_relevance text not null,
  sources           jsonb not null check (jsonb_typeof(sources) = 'array' and jsonb_array_length(sources) > 0),
  last_verified     date not null,
  note              text,
  published         boolean not null default true,
  -- Set when an entry is edited on the admin page. seed.sql skips those rows.
  edited_at         timestamptz,
  updated_at        timestamptz not null default now()
);

-- For databases created before these columns existed.
alter table public.governance_entries add column if not exists published boolean not null default true;
alter table public.governance_entries add column if not exists edited_at timestamptz;

alter table public.governance_entries enable row level security;
alter table public.governance_entries force row level security;

-- Anyone may read published entries. Nobody may write through the API: there
-- are no insert/update/delete policies, and the grants below remove the
-- rights. admin.sql then lets a listed admin edit, remove and restore entries, so
-- run admin.sql again if you ever re-run this file.
-- Edits go through data/entries.json -> npm run seed -> SQL editor.
drop policy if exists "governance public read" on public.governance_entries;
create policy "governance public read" on public.governance_entries for select to anon, authenticated using (published);

revoke all on public.governance_entries from anon, authenticated;
grant select on public.governance_entries to anon, authenticated;
