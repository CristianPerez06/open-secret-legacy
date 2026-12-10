## Purpose
Shows everyone in a company what their colleagues voted, in aggregate, and keeps it current while votes arrive, without showing it to anyone outside the company.

## ADDED Requirements

### Requirement: Tally per poll
The app SHALL show the number of votes per option and the total for each poll, counted from the stored votes.

#### Scenario: No votes
- **WHEN** a poll has no votes
- **THEN** the card shows zero votes and no error

#### Scenario: Three votes
- **WHEN** the votes of a mood poll are 4, 4 and 5
- **THEN** the card shows two votes for option 4, one for option 5 and a total of 3

#### Scenario: Option the poll does not have
- **WHEN** a stored vote carries an option the poll does not have
- **THEN** it is not counted

### Requirement: Mood average
For a mood poll the app SHALL also show the average of the options voted, to one decimal.

#### Scenario: Average of three votes
- **WHEN** the votes are 4, 4 and 5
- **THEN** the average shown is 4.3

#### Scenario: No votes yet
- **WHEN** a mood poll has no votes
- **THEN** no average is shown

### Requirement: Petition progress
For a petition the app SHALL show how many of the company's current members signed.

#### Scenario: Some members signed
- **WHEN** 12 of 40 members signed
- **THEN** the card shows "12 of 40 members signed"

#### Scenario: Nobody signed
- **WHEN** nobody signed and the company has 40 members
- **THEN** the card shows "0 of 40 members signed"

### Requirement: Live updates
The app SHALL update the results on every open screen of the company without a reload. The results SHALL always reflect what is stored.

#### Scenario: A vote is accepted
- **WHEN** a vote is accepted
- **THEN** every signed-in screen of that company shows the new tally within 2 seconds

#### Scenario: A member joins
- **WHEN** a new member joins
- **THEN** the petition's denominator updates

#### Scenario: A stored vote is changed
- **WHEN** a stored vote is changed in the database
- **THEN** open screens of that company show the changed tally

### Requirement: Results stay inside the company
The app SHALL show a poll's results only to signed-in people of that company.

#### Scenario: A person from another company
- **WHEN** a person from another company is signed in
- **THEN** they receive neither the results nor the live updates

#### Scenario: No session
- **WHEN** a request for votes carries no session
- **THEN** no rows are returned
