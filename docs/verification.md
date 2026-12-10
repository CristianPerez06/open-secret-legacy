# Verification log

## 2026-12-08: database in the Supabase project `opensecret`

`supabase/schema.sql` applied, then run a second time with no error. Row-level security is
enabled on `members`, `polls` and `votes`; `members` and `votes` are in `supabase_realtime`.

Access rules, checked in one block that rolled back (made-up users through
`set local role` and `request.jwt.claims`; tables were empty afterwards). Every check gave
the expected answer:

| Check | Result |
| --- | --- |
| acme member reads own company's members | 2 of 2 |
| join fills `user_id` and `domain` from the token (email `Ana@ACME.test`) | yes |
| second commitment for the same account | refused (23505) |
| insert naming `domain` or `user_id` | refused (42501) |
| update / delete on `members` | refused (42501) |
| two `ensure_default_polls()` calls | 1 mood poll, 1 petition |
| insert / update / delete on `polls` and on `votes` | refused (42501) |
| `ensure_default_polls_for('other.example')` as a user | refused (42501) |
| user of another company reads members / polls / votes | 0 / 0 / 0 |
| commitments `abc`, `012`, `0` | refused (23514) |
| commitment already in the list | refused (23505) |
| token with no email: reads members / votes, joins | 0 / 0, refused |
| no session (anon) on `members` / `votes` | refused (42501) |

Change 03 task 2.4: verified in SQL only. No Google account on another domain was at hand,
so the live screen of a second company was not checked.

## cast-vote

Deployed with JWT verification off. Supabase's server-side bundler fails with an internal
error on this function: through the MCP tool whenever it bundles `@semaphore-protocol/core`
together with a second local file, and through the CLI even for a single file when Docker is
not running (the CLI then hands the bundling to the server). So:

- `handler.ts` is the function and `protocol.ts` the shared rules; edit these.
- `pnpm build:cast-vote` writes `index.ts`, the handler with the protocol pasted in place of
  its import. It is committed, and a test fails when it is out of date.
- Deploy from the repo root **with Docker running**, so the CLI bundles locally:
  `npx supabase@latest functions deploy cast-vote --no-verify-jwt --project-ref ihdbbhulivltuqllznhw`.
- The MCP tool also deploys the generated `index.ts` uploaded on its own.

Version 19 was deployed through the MCP tool and version 20 through the CLI with Docker
running. `pnpm seed example.org` passed against 19 and `pnpm seed example.net` against 20,
each run twice, the second run exiting with code 0.

Change 02 task 4.2, with curl and no credentials:

| Request | Answer |
| --- | --- |
| `OPTIONS` | `Access-Control-Allow-Headers: content-type` |
| `POST {}` | 400 `invalid_request` |
| `POST` a well-formed made-up vote for a random poll id | 404 `poll_not_found` |

Change 02 tasks 6.1 and 6.3, `pnpm seed example.com`: 6 members added, all 9 votes
(6 mood, 3 petition) accepted, and every forbidden case got its expected answer:
`already_voted` twice, `invalid_proof`, `root_mismatch`, `scope_mismatch`, `invalid_option`,
`group_too_small`, `invalid_request` twice and `poll_not_found`. The vote count was 9
before and after the forbidden cases. The `example.com` members, polls and votes stay in
the database as seed data for the browser checks.

## Testing without Google

Until the Google OAuth client exists, the app can be tried with test accounts:

1. `pnpm test-users [count=2]` creates `opensecret.tester1@gmail.com` and on, with emails
   marked confirmed (nothing is sent), and prints one password they share. Running it again
   resets the password, but only on accounts the script created (it marks them in
   `app_metadata`); it refuses if one of the emails belongs to any other account. They all
   belong to the company `gmail.com`.
2. Put `NEXT_PUBLIC_TEST_SIGN_IN=true` in `.env.local` and run `pnpm dev`: the signed-out
   screen shows an email-and-password form under the Google button.
   Signing in is enough to be a member: the app joins automatically.
3. Voting opens at five members, so two testers alone cannot vote. `pnpm seed gmail.com` adds
   six demo members (who also cast votes), which opens voting for the testers.
4. In the Supabase dashboard, Authentication → Sign In / Providers, turn **Allow new users to
   sign up** off, so only the accounts created by the script (with the secret key) exist.

To start the checks over:

1. In the SQL editor, run `truncate public.votes, public.members, public.polls restart identity;`.
   It removes every poll, member and vote and keeps the tester accounts.
2. Run `pnpm seed gmail.com` before the testers sign in, so each tester's window shows the
   member count go from 6 to 7 to 8 as they join.
3. Nothing is needed in the browser. On the next load the app sees that the account is no
   longer a member, drops the identity it kept in `localStorage` and joins again with a new
   one. Records of earlier votes point at polls that no longer exist and are ignored. To be
   thorough, clear the site data for `localhost:3000` (DevTools → Application → Storage),
   which also signs you out.

This is a test-only exception to change 01 task 1.2, which wants Google as the only provider.
Once Google is set up:

1. Delete the `opensecret.tester…@gmail.com` users (Authentication → Users).
2. Turn the Email provider off and remove `NEXT_PUBLIC_TEST_SIGN_IN` from `.env.local`.
3. Turn **Allow new users to sign up** back on: it is project-wide, and with it off a first-time
   Google user cannot create an account.

## Auth spike

Change 01 task 4.3, with **Allow new users to sign up** off and anonymous sign-ins off:
`pnpm tsx spike/auth-closed.ts` exits with code 0. Email sign-up is refused with
`signup_disabled` and anonymous sign-in with `anonymous_provider_disabled`. The Email provider
itself is still on for the test accounts (see "Testing without Google"), and they still sign in.

## Browser checks, 8 and 9 December 2026

Run in Chrome against `pnpm dev` on localhost, signed in with the test accounts, with the
screens of change 05 (friendly interface) in place, so the wording checked is 05's: "You
voted: 4 · Good" for "You voted: 4", and "All N votes are genuine" / "N of M votes are
genuine, K are not" for "N of N votes verified". Each app instance ran in an iframe whose
`fetch` and `WebSocket` were wrapped before the app loaded, to read and block requests.

A tab left open on the same origin takes part in the cross-tab join lock and joins new
accounts before the tab under test does: close other tabs of the app's origin first.

| Task | Result |
| --- | --- |
| 01 5.2 | First sign-in shows the polls with no join step; the join request body is `{"commitment": …}` only (also: `authenticated` may insert only the `commitment` column); reload and sign-out/sign-in stay joined, with no second join request. The other-browser case shows the one-sentence message and the polls with no vote buttons. |
| 01 5.3 | With the `members` insert blocked: "We couldn't get you set up." and "Try again"; no `opensecret:identity:` key left for the account. Unblocked, "Try again" joins and keeps the key. |
| 01 6.1 | An open screen showed the count rise from 14 to 15 when another account joined, with no reload. |
| 02 3.2 | Today's mood check is the first tab. A poll with "Pizza", "Sushi", "Salad" inserted in SQL appears in a "Polls" tab after a reload with its three labels. |
| 02 5.1 | A vote adds one row; `votes` has only `id`, `poll_id`, `domain`, `nullifier`, `message`, `group_size`, `merkle_root`, `proof`. |
| 02 5.2 | The `cast-vote` request has only a `content-type` header and `credentials: "omit"`; its body is `pollId`, `groupSize`, `proof`. "You voted" survives a reload. |
| 02 5.3 | With the vote record removed, a second vote shows "You had already voted on this poll." and adds no row. |
| 02 6.2 | Not needed: the Edge Function runs (see "cast-vote"). |
| 03 2.1 | Bars, totals, mood average (3.0) and petition progress equal the SQL counts; the new poll shows 0 votes. |
| 03 2.2 | A petition signature in one window moved the other window's count 269 ms after it was accepted; a new member changed "5 of 14" to "5 of 15"; a `message` edited in SQL moved the bars, and back. |
| 03 2.3 | With the Realtime socket pointed at a closed port, a vote in another window did not show for 10 s, and showed once the window got focus. |
| 04 2.1 | The link counts up "Checking 1 of 9…" to "8 of 9…" and ends "All 9 votes are genuine"; the recount equals the tally. It shows "Checking 0 of 0…" for an instant before the total is known. |
| 04 2.2 | Vote #1's `message` edited from 1 to 5: "8 of 9 votes are genuine, 1 is not", the mismatch sentence, and "Vote #1: The stored values differ from the proof". |
| 04 2.3 | Mood vote #9 copied into the petition as #20: "5 of 6 votes are genuine, 1 is not" and "Vote #20: The proof was made for another poll". |
| 04 2.4 | #1 restored and #20 deleted; the petition checks "All 5 votes are genuine". The mood poll had rolled over to 9 December by then, so #1 was confirmed in SQL. |

Not checked here: Google sign-in (01 1.1, 1.2, 4.2) and the Vercel deploy (01 2.2).
