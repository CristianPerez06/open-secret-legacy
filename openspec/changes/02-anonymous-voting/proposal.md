## Why

The main feature of OpenSecret is one flow: a verified employee casts one anonymous vote. After change 01 a company has members, but nothing to vote on and no way to vote. This change adds the polls and the vote path in which a zero-knowledge proof is the only credential, so nothing stored links a vote to a person, not even for whoever runs the database.

## What Changes

- `polls` and `votes` tables with their access rules. Clients read their own company's rows and never write to either table.
- Two polls per company, created automatically the first time a member of that company opens the app: today's mood check (1 to 5) and a sample petition.
- The poll list in the joined state, with the controls to vote.
- One file of protocol rules (the scope of a poll, the format of a vote, the ordered checks and their error codes) shared by the browser, the Edge Function and, in change 04, the audit.
- The Edge Function `cast-vote`: public, with no session. It checks the proof against the company's member list and stores the vote. A unique nullifier per poll gives one vote per member per poll.
- Voting from the browser: the proof is generated locally at a fixed tree depth and sent in a bare request that carries no session.
- A seed script that adds demo members and casts their votes through the same endpoint, then tries the forbidden cases. It is the end-to-end test of the function.

## Capabilities

### New Capabilities
- `polls`: the kinds of poll, the daily mood check and the sample petition that are created automatically, and the poll list.
- `anonymous-voting`: casting one vote per member per poll with a proof as the only credential, the checks a vote must pass, and what is stored about it.

### Modified Capabilities

## Impact

- New files: the second block of `supabase/schema.sql`, `supabase/config.toml`, `supabase/functions/cast-vote/handler.ts` and the `index.ts` generated from it, `scripts/build-cast-vote.ts`, the rest of `supabase/functions/cast-vote/protocol.ts`, `lib/polls.ts`, `lib/vote.ts`, `scripts/seed.ts` and the poll cards.
- Supabase: one Edge Function deployed with JWT verification off, bundled locally (Docker running), and the `votes` table in the Realtime publication.
- The first vote in a browser downloads about 4 MB of proving files from `snark-artifacts.pse.dev`.
- A secret key in `.env.local`, used only by the seed script.
- New scripts: `pnpm seed` and `pnpm build:cast-vote`.
