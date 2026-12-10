## Purpose
Lets any member confirm in their own browser that every stored vote of a poll is genuine and that the count is right, so the result does not rest on trusting whoever runs the database.

## ADDED Requirements

### Requirement: Verification runs in the browser
For any poll, a member SHALL be able to re-check every stored vote and recount, using no server logic beyond reading rows. The audit SHALL apply the same checks as the vote endpoint, except the check on the poll's day, because no time is stored with a vote.

#### Scenario: Every vote is genuine
- **WHEN** every stored vote is genuine
- **THEN** the result is "N of N votes verified" and the recount equals the displayed tally

#### Scenario: No votes
- **WHEN** a poll has no votes
- **THEN** the result is "0 of 0 votes verified" and no error

### Requirement: Altered votes are caught
The audit SHALL mark as invalid any vote whose stored values differ from its proof or whose proof does not verify, and SHALL exclude it from the recount.

#### Scenario: Option edited in the database
- **WHEN** the option of a stored vote is edited in the database
- **THEN** that vote is reported as invalid with the reason, and the recount does not include it

#### Scenario: Option edited in the column and inside the proof
- **WHEN** the option of a stored vote is edited both in its column and inside its stored proof
- **THEN** that vote is reported as invalid because its proof does not verify

#### Scenario: Group size edited
- **WHEN** the group size of a stored vote is edited in the database
- **THEN** that vote is reported as invalid

### Requirement: Fabricated votes are caught
The audit SHALL mark as invalid any vote whose proof was not made against the company's member list, does not belong to this poll, or repeats another vote of the poll.

#### Scenario: Made-up group
- **WHEN** a row is inserted by hand with a proof made against a made-up group
- **THEN** it is reported as invalid

#### Scenario: Proof made for another poll
- **WHEN** a row holds a proof that was made for another poll
- **THEN** it is reported as invalid

#### Scenario: Copy with the nullifier rewritten
- **WHEN** a genuine vote is copied into a second row with its nullifier written with a leading zero
- **THEN** the copy is reported as invalid

#### Scenario: Same nullifier twice
- **WHEN** two stored votes of a poll carry the same nullifier
- **THEN** the later one is reported as invalid

### Requirement: Result and progress
The audit SHALL show progress while it runs and SHALL end with the counts of valid and invalid votes, the recount, and the reason for each invalid vote.

#### Scenario: While it runs
- **WHEN** the audit is running
- **THEN** the card shows how many votes have been checked so far

#### Scenario: The recount differs from the tally
- **WHEN** the recount differs from the displayed tally
- **THEN** the difference is shown prominently
