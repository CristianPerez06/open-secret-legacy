## Context

Change 01 is applied: people sign in and join, and each company has an ordered, append-only member list. See proposal.md for the motivation.

Tested on 5 December 2026 with `@semaphore-protocol/core` 4.14.5, snarkjs 0.7.5 and ffjavascript 0.3.1 (Node 24.15, Apple silicon):

| Check | Result |
| --- | --- |
| Verify a proof | 13 ms. A proof with an edited option fails |
| Same member, same poll | Same nullifier, whatever the tree depth |
| Proof made against a made-up group | Still verifies, so comparing the group root is mandatory |
| Stock `verifyProof` with worker threads blocked | Fails |
| `verifyProof` after seeding a single-thread curve | Passes. 239 ms of CPU for the curve plus two verifications |
| Proof at a fixed tree depth of 10 for a group of 8 | Verifies, and its root is the group's root. 1.1 s per proof in Node, against 0.9 s at the group's own depth |
| A valid proof with its nullifier rewritten with a leading zero, or in hexadecimal | Still verifies |
| A malformed proof (7 points, depth 0, text in a number field) | `verifyProof` throws |
| Rebuild the member tree | 31 ms of CPU for 100 members, 232 ms for 1,000 |
| Proof in a browser, production build of Next.js 16.5 | First proof about 4 s with the download, then about 0.25 s |
| The SQL below | 25 checks passed in an in-memory Postgres (PGlite) with stand-ins for Supabase's roles |

Found in a first build of the app (see `docs/verification.md`): `cast-vote` runs in the real Supabase Edge runtime with the single-thread curve, and `pnpm seed` passes against it. Supabase's **server-side bundler** fails with an internal error on it, though: through the MCP deploy tool whenever it bundles `@semaphore-protocol/core` together with a second local file, and through the CLI even for a single file when Docker is not running (the CLI then hands the bundling to the server). The function is therefore deployed as one generated file, bundled locally; see "Building and deploying the function".

The Edge runtime has no worker threads and allows 2 s of CPU per request. The fallback at the end of this document stays in case it fails on the day.

## Goals / Non-Goals

**Goals:** a member votes from the interface and the vote appears as a row with nothing that identifies them; a second attempt is rejected; the seed script's votes go through the same endpoint.

**Non-Goals:** showing results (change 03); the Verify button (change 04); creating polls from the interface; changing a vote; rate limiting the endpoint; hiding network metadata such as IP addresses from the platform.

## Decisions

### Schema
Add this block to `supabase/schema.sql`. Like the first block, it can be run again without error.

```sql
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
```

Why it is written this way:

- **`polls_shape`** enforces the three kinds: a mood poll has a day and five options, a petition has one, a general poll has two to six.
- **`polls_one_mood_per_day`** is what guarantees one mood poll per company per day, even when two people open the app at once.
- **`votes.domain`** copies the poll's company so the read policy needs no join.
- **`votes` has no timestamp and no user column.** That is the point of the table.
- **Only `service_role` inserts votes.** It is the role of the key the function uses. The table editor runs as the database owner, which is why the operator can still edit a row in the demo.
- **`ensure_default_polls()`** takes the company from the token and returns today's date in the app's timezone. **`ensure_default_polls_for(company)`** exists for the seed script, whose key has no email. The advisory lock makes two simultaneous calls for one company run one after the other.
- The sample petition's text is a placeholder.

### Default polls and the list
On entering the joined state the app calls `rpc("ensure_default_polls")`, which returns today as `"YYYY-MM-DD"`, and then reads `id, kind, question, options, day, created_at` from `polls`. `orderPolls(polls, today)` in `lib/polls.ts` puts today's mood check first, drops the mood polls of other days and sorts the rest by `created_at`, newest first. The browser never uses its own clock to decide what today is.

### Protocol rules: one file, three users
`supabase/functions/cast-vote/protocol.ts` grows to hold everything the browser, the function and the audit must agree on. It still has no imports.

| Export | What it does |
| --- | --- |
| `MIN_GROUP_SIZE = 5`, `MAX_GROUP_SIZE = 1000`, `TREE_DEPTH = 10`, `APP_TIMEZONE = "America/Argentina/Buenos_Aires"` | Constants |
| `scopeOf(pollId)` | The scope of a poll, as a decimal string |
| `todayIn(timeZone, now?)` | `"YYYY-MM-DD"` in that timezone, built from `Intl.DateTimeFormat(...).formatToParts` |
| `parseProof(value)` | A clean copy of a well-formed proof, or null |
| `parseVoteRequest(body)` | Check 1: `{ pollId, groupSize, proof }` holding only the known fields, or null |
| `checkVote({ poll, groupSize, proof, today, rootOfFirst, verify })` | Checks 3 to 8 in order. Returns the first error code, or null |
| `STATUS` | The HTTP status of each error code |

`checkVote` receives the two Semaphore operations as parameters. `rootOfFirst(n)` gives the root of the first n members as a decimal string, or null when the company has fewer than n. `verify(proof)` gives a boolean, and an exception counts as false. This is what keeps the file free of imports, so the function, the browser and vitest all run the same code. `today` is optional: the function passes it, the audit of change 04 does not.

### The checks

| # | Check | Where | On failure |
| --- | --- | --- | --- |
| 1 | The body is `{ pollId, groupSize, proof }` in the format below | `parseVoteRequest` | 400 `invalid_request` |
| 2 | The poll exists | the function | 404 `poll_not_found` |
| 3 | A mood poll's `day` is `today` | `checkVote` | 409 `poll_closed` |
| 4 | `proof.scope` equals `scopeOf(pollId)` | `checkVote` | 400 `scope_mismatch` |
| 5 | `proof.message` is a whole number from 1 to the number of options | `checkVote` | 400 `invalid_option` |
| 6 | `groupSize` is at least `MIN_GROUP_SIZE` | `checkVote` | 409 `group_too_small` |
| 7 | `rootOfFirst(groupSize)` equals `proof.merkleTreeRoot` | `checkVote` | 409 `root_mismatch` |
| 8 | `verify(proof)` is true | `checkVote` | 400 `invalid_proof` |
| 9 | The insert does not hit the unique constraint (Postgres code 23505) | the function | 409 `already_voted` |

The format of check 1: `pollId` is a UUID in lower case; `groupSize` is a whole number from 1 to `MAX_GROUP_SIZE`; `proof.merkleTreeDepth` is a whole number from 1 to 32; `proof.merkleTreeRoot`, `nullifier`, `message` and `scope` are decimal strings; `proof.points` is exactly eight decimal strings.

### Every number has one spelling
A decimal string matches `/^(0|[1-9][0-9]*)$/` and has at most 77 digits. This rule closes a real hole: `verifyProof` reads its numbers with `BigInt()`, so a valid proof whose nullifier is rewritten as "0…" or "0x…" still verifies (tested), and the unique constraint compares text. Without the rule a member could vote twice. With it, the scope and root comparisons can be plain string comparisons.

`parseProof` also returns a new object with only the six known fields, so nothing extra that a client sends can end up in the stored proof.

### Scope and message
- The scope of a poll is its UUID read as a hexadecimal integer: `BigInt("0x" + pollId.replaceAll("-", "")).toString()`. For `3f2b8c1e-6d4a-4f0b-9a57-2c1d0e9b7a66` it is `83967474447379784104921969432148540006`.
- One poll is one scope, so the nullifier is unique per member per poll. Each day's mood check is its own row, which is what makes it one vote per day.
- The message is the option number, starting at 1. Text is avoided on purpose: Semaphore caps text messages and scopes at 31 bytes.

### A fixed tree depth
The browser generates every proof at `TREE_DEPTH = 10`: `generateProof(identity, group, option, BigInt(scopeOf(poll.id)), TREE_DEPTH)`. Semaphore pads the missing levels, and the proof's root is still the group's real root (tested).

The proving files depend on the depth. At the group's own depth they would change every time the company's size crosses a power of two (5 to 8 members, 9 to 16, and so on), and people would download another 4 MB in the middle of the demo. With a fixed depth everybody downloads one pair of files, once. Depth 10 holds 1,024 members, which matches the limit of this version. The cost is a proof about a quarter slower.

### The group is the first N members
A voter fetches the member list fresh before each proof, builds the group from all N commitments (`new Group(commitments.map(BigInt))`) and sends N as `groupSize`. The verifier rebuilds the group from the first N members of that company, ordered by `id`, and compares the roots. People can keep joining while a poll is open, late joiners can vote, and nobody has to open a poll.

Alternative considered: freeze the member list when a poll is created. Rejected because it needs an opening step and locks out anyone who joins during a live demo.

### The Edge Function
The code lives in `supabase/functions/cast-vote/handler.ts`, which imports `./protocol.ts`. The deployed entry point, `index.ts`, is generated from those two files (see "Building and deploying the function"). `verify_jwt = false` is set for it in `supabase/config.toml`:

```toml
[functions.cast-vote]
verify_jwt = false
```

The shape of `handler.ts` (a sketch, not the final code):

```ts
import { withSupabase } from "npm:@supabase/server"
import { Group, verifyProof } from "npm:@semaphore-protocol/core@4.14.5"
import { buildBn128 } from "npm:ffjavascript@0.3.1"
import { APP_TIMEZONE, STATUS, checkVote, parseVoteRequest, todayIn } from "./protocol.ts"

// Edge Functions have no worker threads, and the stock verifyProof starts them.
;(globalThis as any).curve_bn128 ??= await buildBn128(true)

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const answer = (status: number, body: unknown) => Response.json(body, { status, headers: cors })

export default {
  fetch: withSupabase({ auth: "none" }, async (req, ctx) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
    const vote = parseVoteRequest(await req.json().catch(() => null))
    if (!vote) return answer(400, { error: "invalid_request" })

    const db = ctx.supabaseAdmin
    const { data: poll } = await db.from("polls")
      .select("id, domain, kind, options, day").eq("id", vote.pollId).maybeSingle()
    if (!poll) return answer(404, { error: "poll_not_found" })

    const failure = await checkVote({
      poll, groupSize: vote.groupSize, proof: vote.proof, today: todayIn(APP_TIMEZONE),
      rootOfFirst: async (n) => {
        const { data } = await db.from("members")
          .select("commitment").eq("domain", poll.domain).order("id").limit(n)
        return data?.length === n ? new Group(data.map((m) => BigInt(m.commitment))).root.toString() : null
      },
      verify: verifyProof,
    })
    if (failure) return answer(STATUS[failure], { error: failure })

    const { error } = await db.from("votes").insert({
      poll_id: poll.id, domain: poll.domain, nullifier: vote.proof.nullifier,
      message: Number(vote.proof.message), group_size: vote.groupSize,
      merkle_root: vote.proof.merkleTreeRoot, proof: vote.proof,
    })
    if (error?.code === "23505") return answer(409, { error: "already_voted" })
    if (error) return answer(500, { error: "server_error" })
    return answer(200, { ok: true })
  }),
}
```

Points that are easy to get wrong:

- **`auth: "none"` and `verify_jwt = false`.** The proof is the credential. The endpoint must accept a request with no `Authorization` and no `apikey`.
- **CORS allows only `content-type`.** A browser therefore refuses to send the request with an `Authorization` or `apikey` header, so a session cannot ride along even by mistake. This is why the function does not use the `corsHeaders` helper of supabase-js, which allows those headers.
- **The single-thread curve is seeded once, at module load,** before any verification.
- **Database errors other than 23505 answer `server_error`,** including a failed read of the poll or of the members.
- **No logging of bodies or headers.** Log an error code at most.
- If `withSupabase` gets in the way, `Deno.serve` with `createClient(Deno.env.get("SUPABASE_URL"), JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")).default)` is equivalent.

`tsconfig.json` must exclude `supabase/functions/*/handler.ts` and `supabase/functions/*/index.ts`: they are Deno code with `npm:` imports, and `tsc` would fail on them. `protocol.ts` is still type-checked, because `lib/protocol.ts` imports it.

### Building and deploying the function
Edit `handler.ts` and `protocol.ts`, never `index.ts`.

- `scripts/build-cast-vote.ts` exports `bundleCastVote(handler, protocol)`, which returns `handler` with its `import … from "./protocol.ts"` line replaced by the text of `protocol.ts`, under a first line saying the file is generated and must not be edited. `protocol.ts` has no imports, so pasting it in works as is. Run directly, the script writes the result to `supabase/functions/cast-vote/index.ts`.
- `pnpm build:cast-vote` runs it (`tsx scripts/build-cast-vote.ts`).
- `index.ts` is committed. A vitest test reads `handler.ts`, `protocol.ts` and `index.ts` and fails when `bundleCastVote` would write something other than what is on disk, so a stale `index.ts` cannot be deployed unnoticed.
- Deploy from the repo root **with Docker running**, so the CLI bundles locally: `npx supabase@latest functions deploy cast-vote --no-verify-jwt --project-ref <project-ref>`. The CLI follows imports from `index.ts`, which has none that are local, so `handler.ts` is not bundled.
- Without Docker, the Supabase MCP deploy tool also works when it is given the generated `index.ts` alone, with JWT verification off.

Alternative considered: keep `index.ts` as the only file and paste the protocol into it by hand. Rejected because the browser and the audit would then run a copy that can drift from the one the function runs.

### Voting from the browser
`castVote` in `lib/vote.ts`:

1. Read `commitment` from `members`, ordered by `id`.
2. Build the group and generate the proof at `TREE_DEPTH`.
3. Send it: `fetch(CAST_VOTE_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pollId, groupSize, proof }), credentials: "omit" })`. Not through supabase-js, which attaches the signed-in user's token to everything it sends.
4. On `{ ok: true }`, save the option. On `already_voted`, mark the poll as voted. On `root_mismatch`, repeat steps 1 to 3 once. On anything else, show a short message and leave the controls enabled.

`CAST_VOTE_URL` is `NEXT_PUBLIC_CAST_VOTE_URL` when it is set, and otherwise `NEXT_PUBLIC_SUPABASE_URL + "/functions/v1/cast-vote"`.

The vote is remembered under `opensecret:vote:<user id>:<poll id>` as `{ "option": 4 }`, or `{ "option": null }` when the server said `already_voted` and this browser has no record of the option.

A poll card shows one of: the vote controls; "Building your proof…", with a note on the first vote that it downloads about 4 MB; "You voted: 4"; "You had already voted on this poll". The controls are disabled while the company has fewer than `MIN_GROUP_SIZE` members.

### Seed script
`pnpm seed <domain> [members=6]` runs `tsx --env-file=.env.local scripts/seed.ts` with `SUPABASE_SECRET_KEY` from `.env.local`. It:

1. Creates the identities and inserts their commitments into `members` with `user_id` null and the given domain.
2. Calls `ensure_default_polls_for(domain)` and reads the company's polls and its member list.
3. Stops if the company has fewer than five members.
4. Casts each new member's vote on the mood check (a spread of options) and signs the petition for about half of them, through `CAST_VOTE_URL`, exactly as the browser does.
5. Tries the forbidden cases and prints the expected and the actual answer of each: the same proof again and a new proof for another option (`already_voted`); a proof with its option edited (`invalid_proof`); a proof against a made-up group (`root_mismatch`); a mood proof sent to the petition (`scope_mismatch`); a proof for option 7 (`invalid_option`); `groupSize` 3 (`group_too_small`); a stored proof with a leading zero added to its nullifier (`invalid_request`); an unknown poll id (`poll_not_found`); an empty body (`invalid_request`).
6. Checks that the forbidden cases stored nothing.

The script exits with code 0 only if every answer was the expected one. It must end with `process.exit`, because the proving library leaves worker threads open.

### Fallback if the Edge runtime fails
Decide at minute 55 of the build. Because the checks are in `protocol.ts`, the fallback is small: a route handler `app/api/cast-vote/route.ts` on Vercel, which runs on Node, with the same `parseVoteRequest` and `checkVote`, the same single-thread seed, and a supabase-js client created from a server-only `SUPABASE_SECRET_KEY`. Set `NEXT_PUBLIC_CAST_VOTE_URL` to `/api/cast-vote` and run the seed script against it. Nothing else changes.

On the same origin the browser's CORS check no longer blocks an `Authorization` header, so the handler must answer `invalid_request` when the request carries one.

Second fallback: let signed-in members insert votes directly under the unique constraint, and rely on the Verify button of change 04 to do the checking.

## Risks / Trade-offs

- [`cast-vote` does not run in the Edge runtime: workers, CPU limit, npm imports] → the fallback above. Task 4.2 finds out as early as possible.
- [Supabase's server-side bundler fails on the function] → deploy the generated single-file `index.ts`, bundled locally by the CLI with Docker running.
- [The CPU limit is 2 s per request] → the measured cost is about 240 ms on a laptop, so there is room, but the Edge runtime's processors are slower.
- [Two people join within milliseconds and their rows commit out of `id` order] → a voter who read the list in that instant gets `root_mismatch` and retries. A proof takes far longer to generate than that window lasts, so the function and the audit see the same order. A lock per company on joining would close it completely.
- [`group_size` shows roughly when a vote was cast in relation to joins] → it matters only while people are joining. In the demo, ask the room to join first and vote second.
- [`votes.id` shows the order in which votes were stored] → accepted in this version. A primary key on poll and nullifier would remove it.
- [The platform's own logs record the time and IP address of each request] → outside what the app controls. The app stores neither.
- [The venue's network blocks the 4 MB download] → with a fixed depth, the two files can be served from `public/` and passed as the sixth argument of `generateProof`.
- [Anyone can call the endpoint] → an invalid request costs CPU and stores nothing. Rate limiting is out of scope.
- [More than 1,000 members in one company] → not supported in this version: the member list would need paging and the function a cached tree.

## Open Questions

- The text of the sample petition. "Make Fridays meeting-free" is a placeholder; changing it is one line of SQL and affects nothing else.
