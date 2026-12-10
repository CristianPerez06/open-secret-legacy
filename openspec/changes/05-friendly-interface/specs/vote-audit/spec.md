## MODIFIED Requirements

### Requirement: Verification runs in the browser
For any poll, a member SHALL be able to re-check every stored vote and recount, using no server logic beyond reading rows, by pressing a "Check the count" link under the poll's results. The audit SHALL apply the same checks as the vote endpoint, except the check on the poll's day, because no time is stored with a vote.

#### Scenario: Every vote is genuine
- **WHEN** every stored vote is genuine
- **THEN** the result is "All N votes are genuine" and the recount equals the displayed tally

#### Scenario: No votes
- **WHEN** a poll has no votes
- **THEN** the result is "No votes to check yet." and no error

### Requirement: Result and progress
The audit SHALL show progress while it runs. It SHALL end with a one-line plain summary first: "All N votes are genuine" when every vote holds, or "N of M votes are genuine" followed by the number that are not. When the recount differs from the tally on screen, the summary SHALL say so in plain words. The per-option recount and the reason for each invalid vote SHALL be shown under a "Show details" link, closed by default.

#### Scenario: While it runs
- **WHEN** the audit is running
- **THEN** the link reads "Checking N of M…"

#### Scenario: Some votes do not hold
- **WHEN** 2 of 12 stored votes are invalid
- **THEN** the summary reads "10 of 12 votes are genuine, 2 are not", and "Show details" lists the 2 votes with their reasons and the recount per option

#### Scenario: The recount differs from the tally
- **WHEN** the recount differs from the displayed tally
- **THEN** the summary says the results on screen include votes that are not genuine, without opening the details

## ADDED Requirements

### Requirement: The check explains itself
Next to "Check the count" the app SHALL show a "What's this?" link that opens, in place and without a pop-up window, a short explanation: votes are stored in a database that whoever runs the app could edit; every vote comes with a receipt that can't be faked; checking makes the member's own browser match every vote against its receipt and count them again; if anyone changed, added or removed a vote, it shows here. Pressing the link again SHALL close it.

#### Scenario: Opening the explanation
- **WHEN** a member presses "What's this?"
- **THEN** the explanation appears under the link, on phones as on desktops

#### Scenario: Closing it
- **WHEN** the explanation is open and the member presses "What's this?" again
- **THEN** it closes
