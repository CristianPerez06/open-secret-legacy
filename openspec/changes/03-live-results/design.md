## Context

Change 02 is applied: votes are stored in `votes`, the table is in the Realtime publication, and its read policy limits rows to the caller's company. The member list is already live since change 01. See proposal.md for the motivation.

From Supabase's documentation: Realtime checks row-level security for each subscriber on `INSERT` and `UPDATE`. It cannot check a `DELETE`, which is sent with only the primary key.

Not tested yet: Realtime delivering `votes` rows to a person signed in with Google, with row-level security on.

## Goals / Non-Goals

**Goals:** a vote cast in one window moves the bars in another window of the same company, within 2 seconds and without a reload.

**Non-Goals:** a mood trend across days; hiding results until a person has voted, or until enough people have (backlog); the projector view; checking that the stored votes are genuine (change 04).

## Decisions

### The votes the app holds
A map from vote id to `{ poll_id, message }`.

- First load: `select id, poll_id, message from votes` for the polls on screen (`poll_id in (...)`).
- Live: on the same Realtime channel as the members, listen to `INSERT` and `UPDATE` on `public.votes` and write `payload.new` into the map under its id.

Because the map is keyed by id, a row that arrives both in the first load and as an event is counted once, and there is no ordering problem between the two.

Listening to `UPDATE` is deliberate: the results always show what is stored, so when a vote is edited in the table editor the bars move, and the Verify button of change 04 then explains why.

`DELETE` is not listened to. The app never deletes votes, and Realtime cannot limit those events to one company. A deleted vote disappears at the next load.

### Counting
`lib/results.ts`, pure and tested:

| Function | Result |
| --- | --- |
| `tally(messages, optionCount)` | `{ counts, total }`. `counts[i]` is the number of votes for option `i + 1`. A value that is not a whole number from 1 to `optionCount` is ignored |
| `average(counts)` | The mean option number, or null when there are no votes |
| `formatAverage(value)` | One decimal, with `toFixed(1)`: 4.333 gives "4.3" |
| `petitionProgress(signed, members)` | "12 of 40 members signed" |

### What each card shows
- Mood check: a bar per option from 1 to 5 with its count, the total and the average.
- Petition: the progress text and one bar, signed over current members. The denominator is the length of the member list of change 01, so it moves when someone joins.
- General poll: a bar per label with its count, and the total.

Bars are plain CSS: the width of each is its count over the highest count.

### When Realtime does not deliver
The app fetches the votes again after its own vote is accepted and when the window regains focus. A constant, `RESULTS_POLL_MS`, is null by default; set to 3000 it makes the app fetch the votes every 3 seconds. That is the switch to flip on the day if Realtime fails.

## Risks / Trade-offs

- [Realtime with row-level security does not deliver to a person signed in with Google] → the fetches and the constant above. Test it before the day.
- [Every member of a company can read the raw vote rows, proofs included] → the audit of change 04 needs them, and a row holds nothing that identifies the voter.
- [In a very small company the results give people away: five members and five votes of "1"] → the minimum of five members limits this and does not remove it. Revealing results only above a threshold is in the backlog.
- [More than 1,000 votes across the polls on screen] → the API returns at most 1,000 rows per request. Enough for this version; later, count in SQL.
- [A vote deleted in the database stays on open screens until the next load] → accepted, see above.
