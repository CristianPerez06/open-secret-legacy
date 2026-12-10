## 1. Database

- [x] 1.1 Add the SQL of design.md to `supabase/schema.sql` and run the whole file twice in the SQL editor. Verify that the second run gives no error and that `polls` and `votes` show row-level security enabled.
- [x] 1.2 Check the access rules in the SQL editor, inside a transaction that is rolled back, using `set local role authenticated` and `set local request.jwt.claims` for made-up users. Verify that two calls to `ensure_default_polls()` leave one mood poll and one petition; a user of another company sees neither; an insert, an update and a delete on `polls` and on `votes` are refused; and `ensure_default_polls_for('other.example')` is refused.

## 2. Protocol rules

- [x] 2.1 Extend `supabase/functions/cast-vote/protocol.ts` with the constants, `scopeOf`, `todayIn`, `parseProof`, `parseVoteRequest` and `STATUS` of design.md. Verify with vitest: the scope of `3f2b8c1e-6d4a-4f0b-9a57-2c1d0e9b7a66` is `83967474447379784104921969432148540006`; 02:30 UTC on 8 December 2026 is `2026-12-07` in the app's timezone; a well-formed request is accepted and comes back without its extra fields; a nullifier with a leading zero, a nullifier in hexadecimal, a numeric `message`, seven points, a `pollId` that is not a UUID and a `groupSize` of 2.5 are each rejected.
- [x] 2.2 Add `checkVote`. Verify with vitest, using fake `rootOfFirst` and `verify`: a good vote returns null; each of `poll_closed`, `scope_mismatch`, `invalid_option`, `group_too_small`, `root_mismatch` (wrong root, and a null root) and `invalid_proof` (false, and an exception) is returned for its case; with two things wrong the earlier check wins; with no `today`, a mood poll of another day is not closed.

## 3. Polls in the app

- [x] 3.1 Create `lib/polls.ts` with `orderPolls(polls, today)`. Verify with vitest that today's mood check comes first, a mood poll of another day is dropped and the rest are newest first.
- [x] 3.2 Load the polls on entering the joined state and show a card per poll with its options. Verify by hand: the first card is today's mood check; a second browser of the same company shows the same poll; a general poll with three options inserted in the SQL editor appears after a reload with its three labels.

## 4. The cast-vote function

- [x] 4.1 Write `supabase/config.toml`, `supabase/functions/cast-vote/handler.ts` and `scripts/build-cast-vote.ts` with the `build:cast-vote` script, as design.md says; generate `index.ts` with `pnpm build:cast-vote`; add the vitest test that compares it with `bundleCastVote`; and exclude `supabase/functions/*/handler.ts` and `supabase/functions/*/index.ts` in `tsconfig.json`. Verify that `pnpm typecheck` and `pnpm test` pass; that `index.ts` has no local import; and that editing `protocol.ts` without running `pnpm build:cast-vote` makes the test fail (undo the edit afterwards).
- [ ] 4.2 With Docker running, deploy `cast-vote` from the repo root with `npx supabase@latest functions deploy cast-vote --no-verify-jwt --project-ref <project-ref>`. Verify with curl and no credentials: `OPTIONS` answers with `Access-Control-Allow-Headers: content-type`; `POST` with `{}` answers 400 `invalid_request`; `POST` with a well-formed made-up vote for a random poll id answers 404 `poll_not_found`.

## 5. Voting in the app

- [x] 5.1 Create `lib/vote.ts` with `castVote` and the vote record in local storage, and wire the poll cards: controls, progress, "You voted", "already voted", controls disabled below five members. Verify by hand with five or more members: a vote on the mood check shows "You voted: 4" and adds one row to `votes` whose columns are only `id`, `poll_id`, `domain`, `nullifier`, `message`, `group_size`, `merkle_root` and `proof`.
- [x] 5.2 Verify by hand in the Network tab that the vote request has no `Authorization` header, no `apikey` header and no cookies, and that the card still shows "You voted: 4" after a reload.
- [x] 5.3 Verify the second attempt by hand: remove the `opensecret:vote:` key in local storage, vote again on the same poll, and check that the card shows that you had already voted and that `votes` has no new row.

## 6. Seed and end-to-end check

- [x] 6.1 Write `scripts/seed.ts` with steps 1 to 4 of design.md, and the `seed` script. Verify that `pnpm seed <domain>` prints every seeded vote as accepted, that those rows are in `votes`, and that it exits with code 0.
- [x] 6.2 Checkpoint at minute 55. If 4.2 or 6.1 fail because of the Edge runtime, build the route handler fallback of design.md, set `NEXT_PUBLIC_CAST_VOTE_URL` to it and verify that `pnpm seed <domain>` exits with code 0 against it.
- [x] 6.3 Add the forbidden cases to the seed script (steps 5 and 6 of design.md). Verify that each prints its expected answer, that `votes` gained no row from them, and that the script still exits with code 0. If the clock is tight, leave this task for last: the tests of 2.2 cover the same rules without the network.
