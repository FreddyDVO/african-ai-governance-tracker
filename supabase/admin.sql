-- African AI Governance Tracker: admin page (edit, remove and restore entries).
-- Run once in the SQL editor of the shared public-tools Supabase project
-- ("fellowship-filter", never Praxium), AFTER schema.sql. Safe to re-run.
--
-- Visitors stay read-only and see published entries only. Accounts listed in
-- governance_admins can also read removed entries and update entries.
-- Nobody can change id or country, insert, or delete through the API.

begin;

alter table public.governance_entries add column if not exists published boolean not null default true;
alter table public.governance_entries add column if not exists edited_at timestamptz;

create table if not exists public.governance_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  added_at   timestamptz not null default now()
);
alter table public.governance_admins enable row level security;
alter table public.governance_admins force row level security;
-- No policies and no grants: the API can't read or change this table.
revoke all on public.governance_admins from anon, authenticated;

create or replace function public.governance_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.governance_admins a where a.user_id = auth.uid());
$$;
revoke all on function public.governance_is_admin() from public, anon;
grant execute on function public.governance_is_admin() to authenticated;

drop policy if exists "governance public read" on public.governance_entries;
create policy "governance public read" on public.governance_entries
  for select to anon, authenticated
  using (published);

drop policy if exists "governance admin read all" on public.governance_entries;
create policy "governance admin read all" on public.governance_entries
  for select to authenticated
  using ((select public.governance_is_admin()));

drop policy if exists "governance admin update" on public.governance_entries;
create policy "governance admin update" on public.governance_entries
  for update to authenticated
  using ((select public.governance_is_admin()))
  with check ((select public.governance_is_admin()));

grant update (
  kind, title, topics, status, date_text, date_label, issuer, regulator_id,
  summary, finance_relevance, sources, last_verified, note, published,
  updated_at, edited_at
) on public.governance_entries to authenticated;

commit;

-- Make yourself the admin. Use the email you sign in to the Fellowship Finder
-- admin page with (same Supabase project, same account), or create a user in
-- Authentication > Users > Add user (auto confirm) first.
-- insert into public.governance_admins (user_id)
--   select id from auth.users where email = 'YOUR-EMAIL' on conflict do nothing;
