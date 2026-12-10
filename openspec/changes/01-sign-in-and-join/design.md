## Context

The repository has no code yet: it holds `README.md`, `docs/technical-plan.md`, `openspec/` and `.claude/`. See proposal.md for the motivation.

Tested on 5 December 2026, before writing this change:

- Semaphore proof generation works in a production build of Next.js 16.5 (Turbopack) with no bundler configuration, in a page marked `"use client"`.
- `identity.export()` gives a 44-character string and `Identity.import()` restores the same commitment.
- The SQL below passed 27 checks of its access rules in an in-memory Postgres (PGlite) with stand-ins for Supabase's roles and `auth` functions. It has not run in a real Supabase project yet.

Not tested yet: Google sign-in, row-level security and Realtime working together in a real project.

## Goals / Non-Goals

**Goals:** a person signs in with Google and becomes a member of their company with no join step (the browser joins automatically), and every open screen of that company shows the member count rise.

**Non-Goals:** polls and voting (change 02); recovering or resetting a lost identity; removing members; blocking public email domains; roles inside a company; any server-side session code.

## Decisions

### Project base
Write the base files by hand: `create-next-app` may refuse a folder that already has files, and this leaves `docs/`, `openspec/` and `.claude/` alone. Next.js 16 App Router, React 19, TypeScript `~6` in strict mode, `"type": "module"`, pnpm, vitest and `tsx`. Scripts: `dev`, `build`, `start`, `typecheck` (`tsc --noEmit`) and `test` (`vitest run`). Alias `@/*` to the root. `.gitignore` covers `node_modules`, `.next`, `.vercel` and `.env*.local`. Styling is plain CSS in `app/globals.css`.

Next.js 16 differs from earlier versions: read `node_modules/next/dist/docs/` before writing Next code.

### Layout

| Path | Holds |
| --- | --- |
| `app/layout.tsx`, `app/page.tsx`, `app/globals.css` | One page. `page.tsx` is a client component |
| `app/privacy/page.tsx` | The privacy policy, static text |
| `components/` | Screens and cards |
| `lib/supabase.ts` | The browser client |
| `lib/company.ts` | `domainOf(email)` |
| `lib/identity.ts` | The identity in local storage |
| `lib/membership.ts` | `resolveMembership`, `membersNeeded`, `join` |
| `lib/protocol.ts` | Re-exports the shared rules |
| `supabase/functions/cast-vote/protocol.ts` | The shared rules, with no imports |
| `supabase/schema.sql` | All the SQL, safe to run again |
| `spike/` | Throwaway checks against the real services |
| `tests/` | vitest |

### Shared rules file
`supabase/functions/cast-vote/protocol.ts` holds the rules that the browser, the Edge Function and the audit must apply identically. It has no imports, so the same file runs in the browser, in Node and in Deno. It sits in the function's folder because the Edge Function of change 02 has to bundle it and can only be sure to bundle a file next to it. The app imports it through `lib/protocol.ts`, which is one line: `export * from "../supabase/functions/cast-vote/protocol"`. In this change it holds only `MIN_GROUP_SIZE = 5`.

Alternative considered: keep the file in `lib/` and copy it into the function's folder before each deploy. Rejected because a copy is a step that can be forgotten.

### Sign-in
supabase-js in the browser, created once in `lib/supabase.ts` from `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Sign in with `signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } })`, follow the session with `onAuthStateChange`, sign out with `signOut()`. The session stays in local storage, which is what keeps a reload signed in. No `@supabase/ssr`, no middleware, no cookies.

Google was chosen over an email link because Supabase's built-in email only delivers to the project's own team, and a custom mail server is one more thing to set up.

In the Supabase project, Google is the only provider that is on. The Email provider and anonymous sign-ins are off, so every email in a token was verified by Google.

### The company
`domainOf(email)` in `lib/company.ts` returns the lower-cased part after the last @, or null. It is used only to display the company. The database never accepts a company from the client: it takes it from the token with `jwt_domain()`.

### Schema
`supabase/schema.sql` is run by hand in the project's SQL editor and can be run again without error. This change adds:

```sql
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
```

Why it is written this way:

- **`revoke all`, then `grant`.** Whether a new table is reachable through the API by default depends on when the Supabase project was created, so the file sets the privileges itself.
- **`grant insert (commitment)`.** A signed-in person can send only the commitment. The account and the company are filled in from the token by the column defaults, and the policy checks them again.
- **No update or delete.** No privilege and no policy exist for them, so the list is append-only for every client.
- **No foreign key from `user_id` to `auth.users`.** Deleting an account must never remove or reorder a commitment, because stored proofs depend on the order of the list. The column is nullable for the demo members that the seed script of change 02 adds with the secret key.
- **The check on `commitment`.** An entry such as "abc" would make `BigInt()` throw for every member of the company when they build the group.
- **`(select public.jwt_domain())` inside the policies.** The `select` lets Postgres work the value out once per query instead of once per row.

### Identity in local storage
Key `opensecret:identity:<user id>`, value `identity.export()`. `lib/identity.ts` exposes `loadIdentity`, `saveIdentity` and `removeIdentity`, and takes the storage object as a parameter so tests can pass a fake one. Semaphore is imported statically from `@semaphore-protocol/core`, as in the tested build.

### Joining
`join()` in `lib/membership.ts` takes the storage and the two database calls as parameters, so its four outcomes can be tested without a network:

1. Load the local identity, or create one with `new Identity()` and save it.
2. Insert `{ commitment: identity.commitment.toString() }` into `members`.
3. If the server rejects it, remove the local identity. A duplicate `user_id` (Postgres code 23505 on `members_user_id_key`) means the account joined from another browser.
4. If no answer arrives, read the account's own row. If it holds this commitment, the person is joined. If there is no row, remove the local identity and show an error. If this read fails too, keep the identity and ask the person to try again.

The order matters: publishing first could leave an account with a commitment whose key was never saved, and there is no reset in this version.

### Which screen to show
After sign-in the app reads the account's own member row (`select commitment from members where user_id = <own id>`) and the local identity. `resolveMembership(ownCommitment, localCommitment)` decides:

| Own row | Local identity | State |
| --- | --- | --- |
| none | none | Not joined: join automatically |
| none | present | Not joined: remove the leftover identity, then join automatically |
| present | the same commitment | Joined |
| present | none, or another commitment | Joined elsewhere: explain that voting is tied to the browser they joined from, and show the polls read-only |

### Member list and live count
`select id, commitment from members order by id` gives the company's list; row-level security limits it to the caller's company. One Realtime channel listens to `INSERT` on `public.members` and adds each new row, ignoring an `id` it already has and keeping the list sorted by `id`. The channel is created once the session exists, so Realtime applies the same row-level security to what it sends. `membersNeeded(count)` returns `max(0, MIN_GROUP_SIZE - count)` for the notice.

Version 1 supports about 1,000 members per company, because the API returns at most 1,000 rows per request by default.

### Privacy policy page
Google lets an OAuth app with an External audience leave "Testing" (where only test users listed by hand can sign in) only once its consent screen names a homepage and a privacy policy on an authorized domain. The app therefore has a static page at `/privacy`, deployed with the first Vercel deploy, and the consent screen uses the Vercel link as homepage, `<vercel link>/privacy` as privacy policy and the Vercel host (`<app>.vercel.app`) as authorized domain.

The page says, in plain words: sign-in is with Google, and the app keeps the account's id and its company (the email's domain), never the name; joining stores one public number made from a secret key that stays in the browser; a vote is stored with no account, email, time or IP address, so nobody, including whoever runs the database, can tell who cast it; Supabase and Vercel host the app, and their own logs are outside the app's control; nothing is shared or sold; a contact email. The signed-out screen links to it.

Until the deploy exists, the OAuth app stays in "Testing" with the team's accounts listed as test users, which is enough to build and check everything except a stranger's sign-in.

### Screens
One page. Signed out: the name, the line "Open to verify, secret to trace", "Sign in with Google" and a "Privacy" link to `/privacy`. Signed in: the company, the member count, the notice while members are missing, "Sign out", and one of three panels: "Setting up your anonymous identity" while the automatic join runs (with the error and "Try again" if it fails), the joined state (empty until change 02 adds the polls), or the joined-elsewhere explanation followed by the polls read-only: results and Verify, no vote buttons. Results are readable by the whole company, so showing them there reveals nothing; which votes are the person's own cannot be shown, because only the identity links a vote to its voter.

## Risks / Trade-offs

- [Google sign-in is misconfigured: redirect URL or consent screen] → test `localhost:3000` and the Vercel link before the day. Last resort on the day: turn the Email provider on with sign-ups off and use accounts created in the Supabase dashboard.
- [gmail.com counts as a company] → intended for the demo, so the whole room lands in one group. Blocking public domains is in the backlog.
- [A person clears their browser data or changes browser] → their identity is gone and there is no reset in this version. The app says so instead of failing silently.
- [Realtime does not deliver] → fetch the member list again when the window regains focus, so the count is right after one click.
- [The SQL has only run in an in-memory Postgres with stand-ins] → task 3.2 repeats the checks in the real project.
- [Members of a company can see which account ids joined] → account ids are opaque and emails are not exposed. A commitment tied to an account is normal in Semaphore: what stays hidden is which member cast a vote.
