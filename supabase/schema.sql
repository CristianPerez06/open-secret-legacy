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

-- 02-anonymous-voting

create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  domain text not null check (domain <> '' and domain = lower(domain)),
  kind text not null check (kind in ('mood', 'petition', 'poll')),
  question text not null check (length(question) between 1 and 200),
  options jsonb not null,
  day date,
  created_at timestamptz not null default now(),
  constraint polls_shape check (
    (kind = 'mood' and day is not null and jsonb_array_length(options) = 5) or
    (kind = 'petition' and day is null and jsonb_array_length(options) = 1) or
    (kind = 'poll' and day is null and jsonb_array_length(options) between 2 and 6)
  )
);

create unique index if not exists polls_one_mood_per_day
  on public.polls (domain, day) where kind = 'mood';

alter table public.polls enable row level security;

revoke all on table public.polls from anon, authenticated, service_role;
grant select on table public.polls to authenticated, service_role;

drop policy if exists polls_select_own_company on public.polls;
create policy polls_select_own_company on public.polls
  for select to authenticated
  using (domain = (select public.jwt_domain()));

create table if not exists public.votes (
  id bigint generated always as identity primary key,
  poll_id uuid not null references public.polls (id),
  domain text not null,
  nullifier text not null,
  message integer not null,
  group_size integer not null,
  merkle_root text not null,
  proof jsonb not null,
  unique (poll_id, nullifier)
);

alter table public.votes enable row level security;

revoke all on table public.votes from anon, authenticated, service_role;
grant select on table public.votes to authenticated;
grant select, insert on table public.votes to service_role;

drop policy if exists votes_select_own_company on public.votes;
create policy votes_select_own_company on public.votes
  for select to authenticated
  using (domain = (select public.jwt_domain()));

-- Creates today's mood check and the sample petition for one company, if missing.
-- Returns "today" in the app's timezone.
create or replace function public.ensure_default_polls_for(company text) returns date
language plpgsql security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if company is null or company = '' then
    raise exception 'no company in the session';
  end if;
  perform pg_advisory_xact_lock(hashtext('opensecret:polls:' || company));
  insert into public.polls (domain, kind, question, options, day)
  values (company, 'mood', 'How are you feeling today?', '["1","2","3","4","5"]', today)
  on conflict (domain, day) where kind = 'mood' do nothing;
  if not exists (select 1 from public.polls where domain = company and kind = 'petition') then
    insert into public.polls (domain, kind, question, options)
    values (company, 'petition', 'Make Fridays meeting-free', '["Sign"]');
  end if;
  return today;
end;
$$;

create or replace function public.ensure_default_polls() returns date
language sql security definer
set search_path = ''
as $$
  select public.ensure_default_polls_for(public.jwt_domain())
$$;

revoke all on function public.ensure_default_polls_for(text) from public, anon, authenticated;
grant execute on function public.ensure_default_polls_for(text) to service_role;
revoke all on function public.ensure_default_polls() from public, anon;
grant execute on function public.ensure_default_polls() to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'votes'
  ) then
    alter publication supabase_realtime add table public.votes;
  end if;
end $$;
