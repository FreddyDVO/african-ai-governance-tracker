-- African AI Governance Tracker: admin page (edit, remove and restore entries).
-- Run once in the SQL editor of the shared public-tools Supabase project
-- ("fellowship-filter", never Praxium), AFTER schema.sql and after the
-- Fellowship Finder's supabase/admin.sql. Safe to re-run.
--
-- Visitors stay read-only and see published entries only. The admins are the
-- Fellowship Finder's: anyone in public.fellowship_admins signs in here with
-- the same email and password. Add or remove an admin there and it applies to
-- both sites. Admins can also read removed entries and update entries.
-- Nobody can change id or country, insert, or delete through the API.

begin;

do $$ begin
  if to_regclass('public.fellowship_admins') is null then
    raise exception 'Run supabase/admin.sql from the fellowship-filter repo first: it creates the shared admin list.';
  end if;
end $$;

alter table public.governance_entries add column if not exists published boolean not null default true;
alter table public.governance_entries add column if not exists edited_at timestamptz;

create or replace function public.governance_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fellowship_admins a where a.user_id = auth.uid());
$$;
revoke all on function public.governance_is_admin() from public, anon;
grant execute on function public.governance_is_admin() to authenticated;

-- An early draft of this file had its own admin list. Nothing uses it now.
drop table if exists public.governance_admins;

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
