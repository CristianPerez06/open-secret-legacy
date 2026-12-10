# Technical plan: OpenSecret, anonymous votes for verified employees

Supabase-sponsored hackathon · week of 7 December 2026 · 90-minute build · version of 5 December 2026
OpenSecret: open to verify, secret to trace.

The OpenSpec changes in `openspec/changes` were written from this plan on 5 December 2026. Where they differ from it, the changes are the reference: they add a fixed tree depth for proofs, a single spelling for every number in a vote, and a shared rules file that sits in the function's folder.

## Summary

In 90 minutes we build a web app where anyone with a company email signs in, joins their company's group and casts votes that nobody can trace back to them, including whoever runs the database. It uses Semaphore zero-knowledge proofs, with Supabase doing the job a blockchain normally does. The pitch: the privacy comes from the proof, not from the chain.

The main feature is one flow: a verified employee casts one anonymous vote. The mood check and the petition are two faces of that flow, and the Verify button is the evidence for it.

**In, in this order:**

1. Sign in with Google. The company is the email domain.
2. Join: the browser creates a secret identity and publishes only its public commitment.
3. Two polls per company, created automatically: today's mood check (1 to 5) and a sample petition.
4. Vote: the browser proves "I am a member of this company and my vote is X". An Edge Function checks the proof and stores the vote. One vote per member per poll.
5. Live results on every open screen.
6. Verify: the browser re-checks every stored vote and recounts.

**Out:** creating polls from the interface, changing a vote, comments, a company admin role, email-link sign-in, blocking public email domains, recovering a lost identity, removing members. They are in the backlog at the end; none is needed for the demo.

**Cut rule:** items 1 to 4 and 6 are the demo. If time runs short, cut in this order: audience participation by QR, live updates (refresh instead), server-side verification (plan B in Risks). Never cut the vote flow or the Verify button.

## Terms

| Term | Meaning here |
| --- | --- |
| Identity | A secret key created in the member's browser. It never leaves it. |
| Commitment | The public value derived from an identity. It is what a member publishes when joining. |
| Group | The ordered list of a company's commitments. Its fingerprint is the root of a Merkle tree built from that list. |
| Proof | A zero-knowledge proof that says "I own one of the commitments in the group with this root, and I send this message for this scope", without saying which commitment. |
| Scope | The topic a member may send only one message about. Here, one poll. |
| Nullifier | A value inside every proof that is the same whenever the same identity uses the same scope. It lets the database reject a second vote without knowing who voted. |
| Message | What the proof is bound to. Here, the number of the chosen option. |

## How this plan maps to OpenSpec

The plan is written so that each part feeds one OpenSpec artifact:

| Part of this plan | Feeds |
| --- | --- |
| Summary, and each change's intent | `proposal.md` (Why, What Changes, Capabilities) |
| The requirement lists under "Changes" | `specs/<capability>/spec.md` |
| Architecture, Data model, Protocol rules, Risks | `design.md` |
| Build order, and each change's "done when" | `tasks.md` |

There are five changes and seven capabilities. Each change carries a numeric prefix and assumes the previous ones are applied.

| Change | Capabilities (spec folders) | Ends with |
| --- | --- | --- |
| `01-sign-in-and-join` | `company-sign-in`, `anonymous-membership` | Two browsers see the member count rise |
| `02-anonymous-voting` | `polls`, `anonymous-voting` | A vote is stored; a second attempt is rejected |
| `03-live-results` | `live-results` | A vote in one window moves the bars in another |
| `04-vote-audit` | `vote-audit` | An edited vote is flagged by Verify |
| `05-friendly-interface` | `plain-language` (new); changes `polls`, `anonymous-voting`, `anonymous-membership`, `vote-audit` | Every screen reads in plain words, with no technical terms outside "What's this?" and "Show details" |

If you prefer one capability per change, split 01 and 02 in two; the requirements below are already grouped by capability.

Suggested `openspec/config.yaml`:

```yaml
schema: spec-driven

context: |
  Language: en
  All artifacts must be written in en.

  Project: OpenSecret. Anonymous votes for verified employees: anyone
  with a company email signs in, joins their company's group and casts votes
  nobody can trace back to them. Semaphore zero-knowledge proofs with Supabase
  in the place of a blockchain. Built for a 90-minute Supabase hackathon.

  Stack: Next.js 16 (App Router), React 19, strict TypeScript, pnpm, vitest.
  Supabase is the only backend: Auth (Google), Postgres with row-level
  security, one Edge Function (cast-vote), Realtime. Semaphore V4 through
  @semaphore-protocol/core. Deployed on Vercel.

  Conventions: Semaphore code runs only in client components and in the Edge
  Function. The session lives in the browser (supabase-js); there is no
  server-side session code. Pure logic goes in lib/ with vitest tests. Nothing
  stored may link a vote to a user. The secret key is never in the client.

  Changes in openspec/changes carry a numeric prefix with the order in which
  they are applied: each one assumes the previous ones are applied.
```

## What is already tested

Tested on 5 December 2026 on this laptop (Apple silicon, Node 24.15) with `@semaphore-protocol/core` 4.14.x, snarkjs 0.7.5 and ffjavascript 0.3.1.

| Check | Result |
| --- | --- |
| Generate and verify a proof with the stock packages (Node) | Works. Verification takes 13 ms |
| Edit the vote inside a proof | Verification fails |
| Same member, same scope | Same nullifier. Another member or another scope gives a different one |
| Proof made against a made-up group | Still verifies, so comparing the group root is mandatory |
| Stock `verifyProof` with worker threads blocked | Fails: it starts worker threads |
| `verifyProof` with a single-thread curve seeded first, workers blocked | Passes. 239 ms of CPU for the curve plus two verifications |
| Rebuild the member tree | 31 ms of CPU for 100 members, 232 ms for 1,000, 1,111 ms for 5,000 |
| "First N members" rule | The root of the first 10 members is reproduced exactly after 5 more join |
| Proof in a browser, production build, Next.js 16.5 (Turbopack) | Works with no configuration. First proof about 4 s, then about 0.25 s |
| Proof in a browser, production build, Vite 8 | Works with no configuration. Semaphore adds about 480 kB to the bundle (140 kB gzipped) |
| Poll UUID used as the scope | Round-trips as a decimal string |
| Identity `export()` and `import()` | Keeps the commitment. The exported key is a 44-character string |

The first proof in a browser downloads about 4 MB of proving files (`semaphore-N.wasm` and `.zkey` from `snark-artifacts.pse.dev`); the library does it automatically.

**Not tested yet:** the Edge Function in the real Supabase runtime, proof generation on phones, and the wiring of Google sign-in, row-level security and Realtime. They are the three tests under "Prepare before the day".

## Architecture and stack

One Next.js app whose pages are client components, and Supabase as the only backend. The browser signs in through Supabase Auth, reads and joins through row-level security, and receives live updates through Realtime. A vote never travels with the session: it goes to one Edge Function as a bare request whose only credential is the proof.

```mermaid
flowchart LR
  B["Browser<br/>identity in local storage<br/>builds the group, makes the proof<br/>Verify button"]
  A["Supabase Auth<br/>Google sign-in"]
  D["Supabase Postgres + RLS<br/>members, polls, votes"]
  F["Edge Function cast-vote<br/>checks proof and group root"]
  R["Supabase Realtime"]
  B -- "signs in" --> A
  B -- "with session: join, read members, polls, votes" --> D
  B -- "without session: sends the proof" --> F
  F -- "stores the vote" --> D
  D -- "new votes and members" --> R
  R --> B
```

| Layer | Choice | Why |
| --- | --- | --- |
| Front | Next.js 16 + React 19 + strict TypeScript, pnpm | Proof generation is tested in a production build |
| Proofs | `@semaphore-protocol/core` 4.14.x (Semaphore V4) | Groups and verification work off-chain. Proving files download on their own |
| Sign-in | Supabase Auth with Google | A verified email with no email to deliver. Supabase's built-in email only reaches the project's own team |
| Data | Supabase Postgres with row-level security | A unique constraint is the double-vote check |
| Verification | Edge Function `cast-vote` with `auth: 'none'` and `verify_jwt = false` | The proof is the credential, and no session may travel with a vote |
| Live | Supabase Realtime, Postgres Changes on `votes` and `members` | Results move on the projector |
| Deploy | Vercel | One link and a QR code for the room |

**Screens.** One page with three states: signed out (the line "Open to verify, secret to trace" and "Sign in with Google"), signed in but not joined (company name, member count, "Join anonymously"), and joined (a card per poll with the vote controls, the results and a Verify button). Adding `?screen=1` shows the projector view: a QR code to the app, the member count and the results in large type.

**Environment.** The client needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The Edge Function gets its keys from the platform. Only the seed script uses a secret key, from a local git-ignored file.

## Data model

| Table | Columns | Notes |
| --- | --- | --- |
| `members` | `id` (identity, gives the join order), `user_id` (unique, nullable), `domain`, `commitment` (unique, decimal string), `created_at` | Append-only. `user_id` is null only for seeded demo members |
| `polls` | `id` (uuid), `domain`, `kind` ('mood', 'petition' or 'poll'), `question`, `options` (JSON array of labels), `day` (mood only), `created_at` | One mood poll per company per day. Option numbers are the 1-based positions in `options` |
| `votes` | `id` (identity), `poll_id`, `domain`, `nullifier`, `message`, `group_size`, `merkle_root`, `proof` (JSON) | Unique on (`poll_id`, `nullifier`). No user id, no timestamp, no IP |

**Access rules.** Row-level security is on for the three tables.

- A SQL helper, `jwt_domain()`, returns the lower-cased part after the @ of the email in the caller's token.
- `members`: a signed-in user reads the rows of their own domain and may insert one row, for themselves and their own domain. Nobody updates or deletes. Clients select only `id` and `commitment`.
- `polls`: a signed-in user reads the rows of their own domain. Clients never write. The default polls are created by a `security definer` function, `ensure_default_polls()`, that any signed-in user may call for their own domain.
- `votes`: a signed-in user reads the rows of their own domain. Clients never write. Only the Edge Function writes.
- `votes` and `members` are in the Realtime publication.
- Google is the only sign-in method. Anonymous sign-ins and email sign-up stay off, so every email in a token is verified.

**Constants.** `MIN_GROUP_SIZE = 5`. `APP_TIMEZONE = 'America/Argentina/Buenos_Aires'`, used to decide what "today" is for the mood check. Version 1 supports about 1,000 members per company: beyond that the member list needs paging and the function needs a cached tree.

## Protocol rules

These rules are the contract between the browser, the Edge Function and the Verify button. All three must apply them identically, so they belong in one shared module in `lib/` wherever the runtime allows.

### Identity and joining

- The identity is created in the browser with `new Identity()` and stored as `identity.export()` in local storage, under a key that includes the user id. It is never sent anywhere.
- Order matters: store the identity locally first, then insert the commitment. If the insert fails, delete the local copy. The other order can leave an account with a published commitment whose key is lost.
- One commitment per account. There is no reset in version 1: a member who signs in on another browser is told that voting is tied to the browser they joined from.

### The group is "the first N members"

A company's member list is append-only and ordered by `id`. A voter builds the group from the whole list they fetched, N members, and sends N with the vote. The verifier rebuilds the group from the first N members of that company and compares the roots.

This means people can keep joining while a poll is open without breaking anyone's proof, late joiners can vote, and nobody has to "open" a poll. N must be at least `MIN_GROUP_SIZE`, because a group of one or two members is not anonymous.

The alternative was to freeze the member list when a poll is created. It was rejected because it needs an opening step and locks out anyone who joins during a live demo.

Two consequences to know about. If two people join at the same instant, a voter can briefly see a list the server orders differently; the function answers `root_mismatch` and the client fetches the list again and retries once. And `group_size` reveals roughly when a vote was cast in relation to joins, which matters only while people are joining.

### Scope and message

- The scope of a poll is its UUID read as a hexadecimal integer: `BigInt("0x" + id.replaceAll("-", ""))`. It appears in the proof as a decimal string.
- One poll is one scope, so the nullifier is unique per member per poll. Each day's mood check is its own poll row, which is what makes it "one vote per day".
- The message is the option number, starting at 1. The mood check uses 1 to 5 and a petition uses 1.
- Text is avoided on purpose: Semaphore caps text messages and scopes at 31 bytes.

### The vote request

`POST /functions/v1/cast-vote` with the JSON body `{ pollId, groupSize, proof }`, where `proof` is the object returned by `generateProof`, unchanged.

The browser sends it with plain `fetch`: no `Authorization` header, no `apikey`, no cookies. supabase-js must not be used for this call, because it attaches the signed-in user's token to everything it sends. The function has to answer the CORS preflight.

The function applies these checks in order and stops at the first failure:

| # | Check | On failure |
| --- | --- | --- |
| 1 | The body has `pollId`, `groupSize` and `proof` with the right types | 400 `invalid_request` |
| 2 | The poll exists | 404 `poll_not_found` |
| 3 | A mood poll accepts votes only on its own day | 409 `poll_closed` |
| 4 | `proof.scope` equals the scope derived from `pollId` | 400 `scope_mismatch` |
| 5 | `proof.message` is a whole number from 1 to the number of options | 400 `invalid_option` |
| 6 | `groupSize` is at least `MIN_GROUP_SIZE` | 409 `group_too_small` |
| 7 | The root of the first `groupSize` members of the poll's company equals `proof.merkleTreeRoot` | 409 `root_mismatch` |
| 8 | `verifyProof(proof)` is true | 400 `invalid_proof` |
| 9 | The insert does not hit the unique constraint | 409 `already_voted` |

On success it answers 200 `{ ok: true }`.

Supabase Edge Functions have no worker threads, and the stock `verifyProof` starts them. Seeding a single-thread curve once, before the first verification, avoids that (tested in Node with workers blocked, not yet in the Edge runtime):

```ts
import { buildBn128 } from "npm:ffjavascript@0.3.1"

;(globalThis as any).curve_bn128 ??= await buildBn128(true)
```

The function must not log request bodies or headers.

### What is stored about a vote

Stored: the poll, the option, the nullifier, the group size, the group root and the proof. Not stored: user id, email, timestamp, IP address, user agent. This is what the table editor shows in the demo.

### The audit (Verify button)

For one poll, entirely in the browser:

1. Fetch the company's members in join order and all the votes of the poll.
2. Compute the group root after each member, so there is one root per possible group size.
3. For each vote, check that: the proof's scope is this poll's scope; the option is valid; the stored `message`, `nullifier`, `merkle_root` columns equal the values inside `proof`; `group_size` is at least `MIN_GROUP_SIZE` and its root equals the root for that size; `verifyProof(proof)` is true; the nullifier has not appeared before.
4. Recount from the valid votes only.
5. Show "N of M votes verified", the recount, and each invalid vote with its reason.

Comparing the stored columns with the proof is what catches an edit made in the table editor, because the results are counted from the columns.

## Changes

Each requirement is one behavior. The bullets under it are its scenarios.

### 01-sign-in-and-join

**Intent:** a person with a company email can sign in and join their company's group from their browser.

Also in this change, with no spec: the project skeleton, the Supabase client, and the migration for `members` and `jwt_domain()`.

**Capability `company-sign-in`**

1. **Google sign-in.** The app SHALL let a person sign in with a Google account and SHALL treat the lower-cased domain of their email as their company.
   - WHEN ana@acme.com signs in THEN the app shows her company as acme.com.
   - WHEN a signed-in person reloads the page THEN they are still signed in.
   - WHEN a person signs out THEN no company data is visible.
2. **Verified emails only.** The system SHALL accept only sign-in methods that verify the email address.
   - WHEN someone tries to sign up with an email and a password THEN the attempt is rejected.
3. **Company-scoped data.** A signed-in person SHALL be able to read the members, polls and votes of their own company only.
   - WHEN a person from acme.com requests polls THEN only acme.com polls are returned.
   - WHEN a request carries no session THEN no rows are returned from any table.

**Capability `anonymous-membership`**

1. **The identity stays in the browser.** The app SHALL create the member's identity in the browser, SHALL keep it only in that browser's local storage, and SHALL never transmit it.
   - WHEN a person joins THEN the commitment is the only identity-derived value sent to the server.
   - WHEN a member reloads the page THEN the same identity is restored and they are still joined.
2. **One commitment per account.** The system SHALL accept exactly one commitment per signed-in account, and only for that account's own company.
   - WHEN a member tries to join again from another browser THEN the join is rejected and the app explains that voting is tied to the browser they joined from.
   - WHEN a person tries to publish a commitment for another company THEN it is rejected.
3. **Saved before published.** The app SHALL store the identity locally before publishing its commitment and SHALL discard it if publishing fails.
   - WHEN publishing the commitment fails THEN no identity remains in local storage.
4. **Append-only member list.** The system SHALL expose a company's commitments in join order and SHALL NOT let clients change or delete them.
   - WHEN a member tries to update or delete a commitment THEN it is rejected.
5. **Member count and minimum size.** The app SHALL show the company's member count, SHALL update it live, and SHALL say how many more members are needed while there are fewer than five.
   - WHEN the company has 3 members THEN the app says 2 more are needed and voting is disabled.
   - WHEN a fifth member joins THEN open screens enable voting without a reload.

**Done when:** two browsers signed in to the same company both show the member count rise when the second one joins.

### 02-anonymous-voting

**Intent:** a member casts exactly one vote per poll, and the vote cannot be linked to them.

Also in this change, with no spec: the migration for `polls` and `votes`, the `ensure_default_polls()` function, and a seed script that adds demo members and casts their votes through the same endpoint. The seed script doubles as the end-to-end test of the function.

**Capability `polls`**

1. **Poll kinds.** The system SHALL support mood polls with options 1 to 5, petitions with the single option "Sign", and general polls with 2 to 6 labelled options.
   - WHEN a mood poll is shown THEN options 1 to 5 are offered.
   - WHEN a petition is shown THEN a single "Sign" action is offered.
2. **Daily mood check.** The system SHALL provide exactly one mood poll per company per calendar day in the app's timezone, created the first time a member of that company opens the app that day.
   - WHEN the first member of the day opens the app THEN today's mood poll exists.
   - WHEN a second member opens the app the same day THEN they see the same poll.
   - WHEN two members open the app at the same moment THEN there is still one mood poll for the day.
3. **Sample petition.** The system SHALL ensure each company has one sample petition from its first use.
   - WHEN the first member of a new company opens the app THEN a sample petition exists for that company.
4. **Polls are read-only for clients.** The system SHALL NOT let clients create, change or delete polls directly.
   - WHEN a member tries to insert or edit a poll THEN it is rejected.
5. **Poll list.** The app SHALL list today's mood check first and then the company's other polls, newest first.
   - WHEN a member opens the app THEN today's mood check is the first card.

**Capability `anonymous-voting`**

1. **A vote is a proof.** To vote, the app SHALL generate in the browser a zero-knowledge proof that the voter is one of the company's members, bound to the chosen option and to the poll.
   - WHEN a member picks option 4 on today's mood check THEN a proof is generated locally and the app shows progress while it runs.
2. **No session travels with a vote.** The vote request SHALL carry no session token, cookie or other account identifier.
   - WHEN a signed-in member votes THEN the request has no `Authorization` header and no cookies.
3. **A valid vote is stored.** The system SHALL store a vote when its proof is valid, comes from the poll's company group, and names a valid option of an open poll.
   - WHEN a member of acme.com sends a valid proof for option 4 of today's mood check THEN the vote is stored and the answer is `{ ok: true }`.
4. **Votes for the wrong poll or option are rejected.** The system SHALL reject a vote whose proof is bound to another poll or to an option the poll does not have, and SHALL store nothing.
   - WHEN a proof made for poll A is sent as a vote for poll B THEN the answer is `scope_mismatch`.
   - WHEN a proof carries option 7 for a mood poll THEN the answer is `invalid_option`.
5. **Votes from outside the group are rejected.** The system SHALL reject a vote whose proof was not made against the poll's company group, or whose proof does not verify.
   - WHEN a proof is made against a made-up group THEN the answer is `root_mismatch`.
   - WHEN the option inside a proof is altered after it was generated THEN the answer is `invalid_proof`.
   - WHEN the group used has fewer than five members THEN the answer is `group_too_small`.
6. **Closed polls reject votes.** The system SHALL accept votes for a mood poll only on that poll's day.
   - WHEN a vote arrives for yesterday's mood poll THEN the answer is `poll_closed`.
7. **One vote per member per poll.** The system SHALL reject a second vote by the same member on the same poll without learning who the member is.
   - WHEN a member who already voted on a poll votes on it again, for any option, THEN the answer is `already_voted` and the first vote stands.
   - WHEN the same member votes on a different poll THEN the vote is accepted.
8. **Nothing identifying is stored.** A stored vote SHALL contain only the poll, option, nullifier, group size, group root and proof, and the function SHALL NOT log request content.
   - WHEN a vote is stored THEN its row has no user id, email, timestamp, IP address or user agent.
9. **Votes are immutable for clients.** The system SHALL NOT let clients insert, change or delete votes directly.
   - WHEN a signed-in member tries to insert a vote row directly THEN it is rejected.
10. **Voter feedback.** The app SHALL tell the member that their vote was counted and which option they chose, remembering it in that browser only.
    - WHEN a vote is accepted THEN the poll card shows "You voted" with the option.
    - WHEN the answer is `already_voted` THEN the card shows that they had already voted.
    - WHEN the answer is `root_mismatch` THEN the app fetches the member list again and retries once.

**Done when:** a vote cast from the interface appears as a row, a second attempt answers `already_voted`, and the seed script's votes go through the same endpoint.

### 03-live-results

**Intent:** everyone in a company sees the results move as votes arrive.

**Capability `live-results`**

1. **Tally per poll.** The app SHALL show the number of votes per option and the total for each poll.
   - WHEN a poll has no votes THEN the card shows zero votes and no error.
2. **Mood average.** For a mood poll the app SHALL also show the average to one decimal.
   - WHEN the votes are 4, 4 and 5 THEN the average shown is 4.3.
3. **Petition progress.** For a petition the app SHALL show how many of the company's current members signed.
   - WHEN 12 of 40 members signed THEN the card shows "12 of 40 members signed".
4. **Live updates.** The app SHALL update the results on every open screen of the company without a reload.
   - WHEN a vote is accepted THEN every signed-in screen of that company shows the new tally within 2 seconds.
   - WHEN a new member joins THEN the petition's denominator updates.
5. **Results stay inside the company.** The app SHALL show a poll's results only to signed-in people of that company.
   - WHEN a person from another company is signed in THEN they receive neither the results nor the live updates.

**Done when:** a vote cast in one window moves the bars in another.

### 04-vote-audit

**Intent:** any member can confirm, in their own browser, that the stored votes are genuine and the count is right.

**Capability `vote-audit`**

1. **Verification runs in the browser.** For any poll, a member SHALL be able to re-check every stored vote and recount, using no server logic beyond reading rows.
   - WHEN every stored vote is genuine THEN the result is "N of N votes verified" and the recount equals the displayed tally.
2. **Altered votes are caught.** The audit SHALL mark as invalid any vote whose stored values differ from its proof or whose proof does not verify, and SHALL exclude it from the recount.
   - WHEN the option of a stored vote is edited in the database THEN that vote is reported as invalid with the reason.
3. **Fabricated votes are caught.** The audit SHALL mark as invalid any vote whose proof was not made against the company's member list or does not belong to this poll.
   - WHEN a row is inserted by hand with a proof made against a made-up group THEN it is reported as invalid.
   - WHEN a row holds a proof that was made for another poll THEN it is reported as invalid.
4. **Result and progress.** The audit SHALL show progress while it runs and SHALL end with the counts of valid and invalid votes and the recount.
   - WHEN the recount differs from the displayed tally THEN the difference is shown prominently.

**Done when:** editing a vote's option in the Supabase table editor makes Verify report one invalid vote.

## Build order for the 90 minutes

The schedule assumes the four changes are already written when the clock starts. Writing them inside the 90 minutes is not budgeted.

| Minutes | What | Done when |
| --- | --- | --- |
| 0 to 8 | Project: Next.js app, supabase-js, environment variables, empty deploy on Vercel | The Vercel link loads |
| 8 to 25 | Change 01: sign in and join | Two browsers see the member count rise |
| 25 to 55 | Change 02: polls, `cast-vote`, voting interface, seed script | A vote is stored and a second attempt is rejected |
| **55 (checkpoint)** | If `cast-vote` is not accepting votes, switch to plan B for verification | |
| 55 to 65 | Change 03: live results | A vote in one window moves the bars in another |
| 65 to 75 | Change 04: Verify button | An edited vote is flagged |
| 75 to 82 | Deploy, projector view with the QR code, test on a phone | A phone signs in, joins and votes |
| 82 to 90 | Rehearse the demo twice, then stop changing code | The demo runs in two minutes |

## Prepare before the day

- [ ] Confirm in the rules what may be prepared: accounts, configuration, the OpenSpec changes, seed data
- [x] Write the four OpenSpec changes from this plan (done on 5 December 2026, in `openspec/changes`)
- [ ] Supabase project: Google provider on, anonymous sign-ins and email sign-up off, Site URL and redirect URLs set for `localhost:3000` and the Vercel link
- [ ] Google Cloud: an OAuth client with Supabase's callback URL, and a consent screen that lets any Google account sign in, not only listed test users
- [ ] Vercel: the project created so its link is known in advance (the redirect URLs need it)
- [ ] Test 1: `cast-vote` inside a real Supabase Edge Function with the single-thread curve. Note the CPU time and whether the npm imports load
- [ ] Test 2: generate a proof on two real phones (Safari on iOS, Chrome on Android) over mobile data
- [ ] Test 3: Realtime delivering a `votes` insert to a user signed in with Google, with row-level security on
- [ ] Demo data: the sample petition's text, and either two Google accounts on the same domain or the seed script's members
- [ ] Record a video of the working demo as a fallback

## Demo script

About two minutes.

1. Open with the question: would you answer honestly if HR could see your name?
2. Show the QR code. The room signs in with Google and joins; the member count climbs.
3. Everyone votes on the mood check; the bars move.
4. Open the Supabase table editor: this is everything stored about a vote. No name and no time.
5. Vote a second time: rejected.
6. Edit a vote in the table, press Verify: one invalid vote, flagged in the browser.
7. Show the petition: same engine, "N of M members signed".
8. Close: the privacy comes from the proof, not from the chain. A chain adds a notary nobody owns; here Postgres is the notary, and one button checks its work. OpenSecret: open to verify, secret to trace.

**Questions to expect**

- *What can the operator still do?* Drop votes, or show one person a doctored member list to unmask them. Both are detectable, with a vote receipt and a group fingerprint; they are the first two items of the backlog.
- *Why not a blockchain?* It would add one thing: a member list and a vote log that nobody can quietly change. It would also add fees and a relay server, since a vote sent from your own wallet gives you away.
- *Could timing give a voter away?* No time is stored with a vote. Network-level metadata, such as IP addresses seen by the platform, is outside what the app controls.

## Risks and plan B

| Risk | Plan B |
| --- | --- |
| `cast-vote` does not run in the real Edge runtime (workers, CPU cap, npm imports) | First, the same checks in a Next.js route handler on Vercel, which runs on Node, writing with a secret key kept in a server variable. Second, direct inserts under the unique constraint with the Verify button doing the checking. Decide at minute 55 |
| Google sign-in is misconfigured (redirect URL, consent screen) | Test both URLs beforehand. On the day, fall back to demo accounts created in the Supabase dashboard |
| Phones are slow, or the venue Wi-Fi blocks the 4 MB download | Demo from two laptop windows with seeded members. The QR code is optional |
| Fewer than five people join | The seed script adds demo members beforehand |
| Realtime does not deliver | Fetch again after one's own vote, and poll every 3 seconds on the projector view |
| `root_mismatch` when many people join at once | The client fetches the list again and retries once. In the demo, ask the room to join first and vote second |
| The mood check rolls over to a new day mid-demo | "Today" follows `APP_TIMEZONE`, not UTC |
| Time runs out | Cut in the order given in the Summary |

## Backlog

Later changes, roughly in order of value for the pitch.

| Change | What it adds |
| --- | --- |
| `05-vote-receipt` | The browser remembers its nullifier and highlights "your vote is counted", which catches dropped votes |
| `06-group-fingerprint` | The group root shown as four emojis. Colleagues who see the same four know they were shown the same member list |
| `07-change-vote` | A second vote with the same nullifier replaces the first |
| `08-create-polls` | A form to create a petition or a poll while signed in |
| `09-anonymous-poll-creation` | Polls created with a proof, with week and slot as the scope, so each member gets a few anonymous polls a week |
| `10-threshold-reveal` | A petition's count stays hidden until enough people signed. Enforced by a view, not by cryptography |
| `11-export` | Members and proofs as one file that anyone can verify offline |
| `12-comments` | Comments where the nullifier works as a nickname inside one thread |
| `13-move-identity` | Export the secret identity from the browser that joined (text or QR code) and import it in another, which can then vote and find its own past votes through their nullifiers. Anyone holding the export can vote as the person and see how they voted, so the export must say so |

Product work beyond the hackathon: block public email domains, re-verify membership periodically so people who leave lose access, reset a lost identity, a mood trend across days, a scheduled job that creates the daily poll, and proving the email domain in zero knowledge so the app never sees the address.

## Assumptions to confirm

- Next.js 16, because it is your usual stack. Vite passed the same test and would also work.
- Google sign-in, with gmail.com counting as a company in the demo so the whole room lands in one group.
- A minimum group of five members.
- "Today" in Buenos Aires time.
- No timestamp on votes.
- The plan and the OpenSpec artifacts in English.
