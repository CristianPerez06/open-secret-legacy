## MODIFIED Requirements

### Requirement: Poll list
The app SHALL show the company's polls in tabs by kind, in this order: "Today's mood", "Petitions" and "Polls". A tab with no polls SHALL be hidden, and the first visible tab SHALL be selected when the app opens. "Today's mood" SHALL hold only today's mood check; mood checks of other days SHALL NOT be listed. "Petitions" and "Polls" SHALL list their polls newest first. A tab holding a poll the member can still vote on in this browser SHALL show a dot. A person SHALL see only the polls of their own company.

#### Scenario: Order
- **WHEN** a member opens the app and the company has a mood check, a petition and a general poll
- **THEN** the tabs read "Today's mood", "Petitions", "Polls", and "Today's mood" is selected

#### Scenario: Empty tab
- **WHEN** a company has no general polls
- **THEN** there is no "Polls" tab

#### Scenario: Yesterday's mood check
- **WHEN** a company has a mood poll for yesterday and one for today
- **THEN** only today's is listed

#### Scenario: Something left to vote on
- **WHEN** a member has voted on today's mood check but not on the petition
- **THEN** the "Petitions" tab shows a dot and "Today's mood" does not

#### Scenario: Browser that cannot vote
- **WHEN** a member views the polls in a browser where they cannot vote
- **THEN** no tab shows a dot

#### Scenario: Another company's polls
- **WHEN** a person from acme.com opens the app
- **THEN** only acme.com polls are listed

## ADDED Requirements

### Requirement: Mood option labels
The app SHALL show the mood options with a word next to the number: "1 · Rough", "2 · Meh", "3 · Okay", "4 · Good", "5 · Great", on the vote buttons and in the results. The stored options and option numbers SHALL NOT change.

#### Scenario: Mood buttons
- **WHEN** a member sees today's mood check
- **THEN** the buttons read "1 · Rough" to "5 · Great"

#### Scenario: Mood results
- **WHEN** a mood check has votes
- **THEN** each results bar carries the same label as its button
