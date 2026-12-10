## Why

After change 02 votes are stored, but nobody sees the outcome. Results that move while people vote are the visible payoff of the demo, and they show Supabase Realtime doing the job a blockchain's event log would do.

## What Changes

- Each poll card shows the votes per option and the total.
- A mood check also shows the average, and a petition shows how many of the company's current members signed.
- Results update on every open screen of the company without a reload, through Realtime on the `votes` table. A new member updates the petition's denominator.
- Results reach only signed-in people of the poll's company: the same row-level security covers the rows that are read and the live updates.

## Capabilities

### New Capabilities
- `live-results`: the tally of each poll, the mood average, the petition's progress, and their live update inside the company.

### Modified Capabilities

## Impact

- New files: `lib/results.ts` and the results part of the poll cards.
- Supabase: a Realtime subscription to `votes`, which change 02 already added to the publication. No schema change and no change to the function.
