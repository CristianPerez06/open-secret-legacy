## Why

OpenSecret's claim is that a plain database can stand where a blockchain usually does, because anyone can check its work. Until now a member has to trust the count they are shown. This change lets any member re-check every stored vote of a poll in their own browser and recount, which is the evidence behind the whole pitch.

## What Changes

- A Verify button on every poll card.
- The audit runs entirely in the browser: it reads the company's member list and the poll's votes, and applies the same rules as the vote endpoint, from the same file.
- It reports "N of M votes verified", the recount from the valid votes only, and every invalid vote with its reason.
- A vote edited in the database, a vote inserted by hand, a vote copied from another poll and a duplicated vote are all reported as invalid.
- When the recount differs from the tally on screen, the difference is shown prominently.

## Capabilities

### New Capabilities
- `vote-audit`: re-checking every stored vote of a poll in the browser, recounting, and reporting what does not hold.

### Modified Capabilities

## Impact

- New files: `lib/group.ts`, `lib/audit.ts` and the Verify part of the poll cards.
- Reads the full `votes` rows of one poll, proofs included, and the company's member list. No schema change, no change to the function and no new dependency.
