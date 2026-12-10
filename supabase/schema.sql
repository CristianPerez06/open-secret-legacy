-- OpenSecret schema. Run the whole file in the Supabase SQL editor; it is safe to run again.

-- 01-sign-in-and-join

-- The caller's company: the part of the token's email after the last @, lower-cased.
create or replace function public.jwt_domain() returns text
language sql stable
set search_path = ''
as $$
  select lower(substring(auth.jwt() ->> 'email' from '@([^@]+)$'))
$$;

create table if not exists public.members (
  id bigint generated always as identity primary key,
  user_id uuid unique default auth.uid(),
  domain text not null default public.jwt_domain() check (domain <> '' and domain = lower(domain)),
  commitment text not null unique check (commitment ~ '^[1-9][0-9]{0,76}$'),
  created_at timestamptz not null default now()
);

alter table public.members enable row level security;

revoke all on table public.members from anon, authenticated, service_role;
grant select on table public.members to authenticated, service_role;
grant insert (commitment) on table public.members to authenticated;
grant insert on table public.members to service_role;

revoke all on function public.jwt_domain() from public, anon;
grant execute on function public.jwt_domain() to authenticated, service_role;

drop policy if exists members_select_own_company on public.members;
create policy members_select_own_company on public.members
  for select to authenticated
  using (domain = (select public.jwt_domain()));

drop policy if exists members_insert_self on public.members;
create policy members_insert_self on public.members
  for insert to authenticated
  with check (user_id = (select auth.uid()) and domain = (select public.jwt_domain()));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'members'
  ) then
    alter publication supabase_realtime add table public.members;
  end if;
end $$;

