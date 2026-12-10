## Context

Changes 01 to 03 are applied. `supabase/functions/cast-vote/protocol.ts` already holds `parseProof` and `checkVote`, the rules the vote endpoint applies, and `lib/results.ts` holds `tally`. Each stored vote keeps its full proof, its `group_size` and its `merkle_root`. See proposal.md for the motivation.

Tested on 5 December 2026: computing the root after each of 1,000 members takes about 1.2 s in Node, and `verifyProof` runs in a browser in a production build of Next.js 16.5.

## Goals / Non-Goals

**Goals:** after a vote's option is edited in the Supabase table editor, Verify reports exactly one invalid vote with its reason, and the recount differs from the tally on screen.

**Non-Goals:** detecting a vote that was dropped (the vote receipt in the backlog); detecting that different people were shown different member lists (the group fingerprint in the backlog); proving that every listed member is a real employee; an export for checking offline.

## Decisions

### `auditPoll`
`auditPoll({ poll, roots, votes, verify, onProgress })` in `lib/audit.ts` returns `{ total, valid, invalid, recount, stored }`, where `invalid` is a list of `{ id, reason }`. It imports nothing from Semaphore: like `checkVote`, it receives `verify` as a parameter, and `roots` as data. vitest can therefore run it with real roots and a fake verifier, without downloading anything.

`prefixRoots(commitments)` in `lib/group.ts` produces `roots`: it adds the members to a `Group` one at a time and records `group.root.toString()` after each, so `roots[n - 1]` is the root of the first n members.

### The steps
1. Read `commitment` from `members` ordered by `id`, and every column of the poll's `votes` ordered by `id`. Always fresh, never from what the page already holds.
2. Compute `roots`.
3. Check each vote in `id` order. The first check that fails gives the reason:

| Order | Check | Reason | Shown as |
| --- | --- | --- | --- |
| 1 | `parseProof(vote.proof)` is not null | `malformed` | The stored proof is not in the expected format |
| 2 | `String(vote.message)`, `vote.nullifier` and `vote.merkle_root` equal `message`, `nullifier` and `merkleTreeRoot` inside the proof | `altered` | The stored values differ from the proof |
| 3 | `checkVote` with `groupSize: vote.group_size`, `rootOfFirst: (n) => roots[n - 1] ?? null` and no `today` | `scope_mismatch` | The proof was made for another poll |
| | | `invalid_option` | The option does not exist in this poll |
| | | `group_too_small` | The group had fewer than five members |
| | | `root_mismatch` | The proof was not made against this company's member list |
| | | `invalid_proof` | The proof does not verify |
| 4 | The nullifier was not used by an earlier valid vote | `duplicate` | Another vote already used this nullifier |

4. `stored` is `tally` over all the rows, by their `message` column: what the cards show. `recount` is `tally` over the valid votes only.

### Why the columns are compared with the proof
The results are counted from the columns. An edit in the table editor changes the count without touching the proof, and this comparison is what catches it. An edit to the proof itself fails the verification instead.

### Why the format is checked first
A valid proof with its nullifier rewritten with a leading zero still verifies. Checking the format first means a copy of a genuine vote under another spelling is reported, not counted.

### Why the day is not checked
No time is stored with a vote, so the audit cannot know when it was cast. A mood poll's day is enforced only when the vote is accepted.

### Verify in the card
A "Verify" button on each poll card. While it runs: "Checking 12 of 40…". At the end: "40 of 40 votes verified", or "39 of 40 votes verified, 1 invalid" with the list of invalid votes (id and reason) and the recount next to the stored tally. When the two differ, one highlighted line says so, for example "The tally on screen includes 1 vote that does not verify".

`verify` is the stock `verifyProof` of `@semaphore-protocol/core`; in a browser it can use its worker threads.

### What a clean audit proves, and what it does not
It proves that every counted vote was cast by the holder of one of the listed commitments, for this poll and this option, and that no commitment was counted twice.

It does not prove that no vote was dropped. It does not prove that every listed commitment belongs to a real employee: whoever runs the database could add commitments and vote with them, which shows as a higher member count. The demo members of the seed script are exactly that. And it does not prove that everyone was shown the same member list.

## Risks / Trade-offs

- [The audit trusts the member list it is given] → see above. The member count is visible to everyone, and the group fingerprint in the backlog lets colleagues compare lists.
- [A large poll is slow to verify on a phone] → progress is shown, and a vote takes tens of milliseconds on a laptop. Fine for the sizes of the demo.
- [More than 1,000 votes in one poll, or more than 1,000 members] → the API returns at most 1,000 rows per request. Not supported in this version.
- [A genuine vote accepted during the join race described in change 02 would be flagged] → that window lasts milliseconds and a proof takes far longer to generate.
