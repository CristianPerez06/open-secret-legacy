## Context

Changes 01 to 04 built every screen as one column inside `components/`: `SignedIn` (top bar and member count), `MembershipPanel` (joining, joined elsewhere), `PollList` and `PollCard` (vote controls, `Results`, `VerifyPanel`). User-facing text lives in three kinds of place: literals in components, `VOTE_ERROR_MESSAGES` in `lib/vote.ts`, `AUDIT_REASON_TEXT` in `lib/audit.ts`, and error strings in `useCompanyLive` and `useMembership` that append the raw `error.message`. Tests cover only `lib/` (vitest, node environment); there are no component tests. See proposal.md for why.

## Goals / Non-Goals

**Goals:**
- Every rule in the specs is met with the screens' existing data: nothing new is fetched or stored on the server.
- The parts that can be tested without a browser (grouping polls into tabs, the dot, mood labels, the audit summary line, the plain error tables) live in `lib/` as pure functions with tests.

**Non-Goals:**
- A component test setup. The screens are checked by hand, as the earlier changes did.
- Hiding results until a member has voted, the projector view, or any change to what is stored or how votes are checked.
- Translating the app; it stays in English.

## Decisions

**Tabs are local state, not routes.** A `PollTabs` component holds the selected tab in React state and renders the existing `PollCard`s of that tab. The page stays a single client page, as the project's conventions require, and nothing needs to survive a reload except the default (first visible tab). *Alternative:* a `?tab=` query parameter, rejected because sharing a tab is not a need and it adds routing for no visible gain.

**Grouping and the dot are pure.** `lib/polls.ts` gains `pollTabs(polls)`, which returns the visible tabs in order with their polls (mood first, then petitions and polls newest first, reusing `orderPolls`), and `tabHasUnvoted(polls, hasVoted)`, where `hasVoted` reads the per-browser vote record `PollCard` already keeps (`loadVoteRecord`). `PollCard` already updates that record when a vote is accepted; the list re-reads it through a callback so the dot clears at once. In a read-only browser the dot is off.

**Mood labels are a display mapping.** The stored options stay `"1"`…`"5"`: the schema checks five options and option numbers are positions, so changing the data would touch the database and the protocol for a wording change. A `moodLabel(option)` helper in `lib/polls.ts` returns "1 · Rough" … "5 · Great", used by the buttons, the "You voted" line, the results bars and the recount table.

**Plain error tables, with a guard test.** `VOTE_ERROR_MESSAGES` is rewritten in plain words (for example `invalid_proof` and `scope_mismatch` become "Your vote couldn't be counted. Please try again."). The hooks and `PollList` stop appending `error.message` and use fixed plain messages, keeping the raw text in `console.error` for debugging. A test asserts that no string in `VOTE_ERROR_MESSAGES` and the other on-screen message tables contains a banned term from the `plain-language` spec. `AUDIT_REASON_TEXT` is exempt: it is shown only under "Show details", where the spec allows technical terms.

**The count check keeps its engine.** `VerifyPanel` is restyled, not rewritten: `auditPoll`, the fresh reads and the 1,000-row guard stay as they are. The button becomes a link-styled button "Check the count". The summary line comes from a new pure `auditSummary(result, shown)` in `lib/audit.ts`, so the wording of "All N votes are genuine", "N of M votes are genuine, K are not", "No votes to check yet." and the mismatch sentence is tested. The recount table and the invalid list move into a native `<details>` with the summary "Show details". "What's this?" is a button with `aria-expanded` that shows the explanation paragraph in place: tooltips do not open on phones, and the demo audience is on phones.

**The waiting screen sits where the polls go.** When membership is `joined` or `joined-elsewhere` and the member count is below `MIN_GROUP_SIZE`, `MembershipPanel` renders a `WaitingPanel` instead of `PollList`; the existing notice in `SignedIn`'s count card is removed, since the waiting screen says the same thing. Because the member count is already live, the polls appear when the fifth member joins. `PollList` is not mounted until then, so `ensure_default_polls` runs at that moment rather than earlier, which changes nothing a member can see. "Copy invite link" calls `navigator.clipboard.writeText(window.location.origin)` and shows "Link copied" for two seconds.

## Risks / Trade-offs

- [The clipboard is unavailable on plain http or in some in-app browsers] → On failure the button is replaced by the address as selectable text, so it can be copied by hand.
- [Hiding the polls below five members hides that polls exist] → The waiting screen says voting opens at five members; the polls had no usable controls before anyway.
- [Plain messages lose information when debugging] → The raw error goes to `console.error`.
- [Tab dots depend on the per-browser vote record] → A vote cast before this change in the same browser is already recorded; a cleared browser shows a dot until the member tries to vote and gets "You had already voted", which is the same limit "You voted" has today.
- [Change 04's proposal and `docs/technical-plan.md` describe a "Verify button" and a card per poll] → This change supersedes that wording; the protocol and the audit are untouched.

## Migration Plan

UI only: deploy as usual on Vercel. Rollback is a redeploy of the previous build; no data is affected.
