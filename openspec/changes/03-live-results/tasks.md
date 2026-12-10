## 1. Counting

- [ ] 1.1 Create `lib/results.ts` with `tally`, `average`, `formatAverage` and `petitionProgress` as design.md says. Verify with vitest: no votes give zero counts, a total of 0 and a null average; 4, 4 and 5 on a five-option poll give counts `[0, 0, 0, 2, 1]`, a total of 3 and "4.3"; a 9 on a five-option poll is ignored; `petitionProgress(12, 40)` is "12 of 40 members signed".

## 2. Results in the app

- [ ] 2.1 Load the votes of the polls on screen and show the results in each card by kind (bars, total, mood average, petition progress). Verify by hand after `pnpm seed`: the counts on each card equal `select message, count(*) from votes where poll_id = '<id>' group by message`, and a poll with no votes shows zero votes.
- [ ] 2.2 Subscribe to `INSERT` and `UPDATE` on `votes` through Realtime. Verify by hand with two windows of the same company: a vote cast in one moves the bars in the other within 2 seconds, with no reload; a new member changes the petition's denominator; a `message` edited in the Supabase table editor moves the bars.
- [ ] 2.3 Add the fetches for when Realtime does not deliver, and `RESULTS_POLL_MS`. Verify by hand that with Realtime blocked in the browser (block the `realtime` WebSocket) the results are right again after the window regains focus.
- [ ] 2.4 Verify that results stay inside the company: in the SQL editor, a made-up user of another company (`set local role authenticated` and `set local request.jwt.claims`) reads zero rows of `votes`. If a Google account on another domain is at hand, also verify that a vote in the first company changes nothing on its screen; if not, say so in the report.
