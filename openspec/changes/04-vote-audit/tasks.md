## 1. Audit logic

- [ ] 1.1 Create `lib/group.ts` with `prefixRoots(commitments)`. Verify with vitest that for five commitments it returns five roots and that the last one equals the root of a `Group` built from the five.
- [ ] 1.2 Create `lib/audit.ts` with `auditPoll` as design.md says. Verify with vitest, using real roots and a fake `verify`: all genuine votes give N of N and a recount equal to the stored tally; an edited `message` column gives `altered` and a recount one short of the stored tally; a proof with another poll's scope gives `scope_mismatch`; a root that is not one of the prefix roots gives `root_mismatch`; a `group_size` of 3 gives `group_too_small`; `verify` returning false gives `invalid_proof`; a copy with a leading zero in its nullifier gives `malformed`; a repeated nullifier gives `duplicate` for the later row; no votes give 0 of 0.

## 2. Verify in the app

- [ ] 2.1 Add the Verify button, the progress line and the result panel to the poll cards. Verify by hand on a poll with seeded votes: the card counts up while it checks, ends with "N of N votes verified", and the recount equals the tally on the card.
- [ ] 2.2 Verify the altered vote by hand: change the `message` of one vote in the Supabase table editor and press Verify. The result reports one invalid vote with "The stored values differ from the proof", and the difference between the recount and the tally is highlighted.
- [ ] 2.3 Verify the fabricated vote by hand: in the SQL editor, copy one mood vote into the petition with `insert into public.votes (poll_id, domain, nullifier, message, group_size, merkle_root, proof) select '<petition id>', domain, nullifier, message, group_size, merkle_root, proof from public.votes where id = <vote id>`, and press Verify on the petition. That row is reported with "The proof was made for another poll".
- [ ] 2.4 Put the data back: restore the edited `message`, delete the copied row, and verify that both polls report every vote as verified again.
