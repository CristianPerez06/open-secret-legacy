## Purpose
Gives each company something to vote on from the first minute: a daily mood check and a sample petition, created automatically, that clients can read but never change.

## ADDED Requirements

### Requirement: Poll kinds
The system SHALL support mood polls with options 1 to 5, petitions with the single option "Sign", and general polls with 2 to 6 labelled options. An option's number SHALL be its position in the poll's list of options, starting at 1.

#### Scenario: Mood poll
- **WHEN** a mood poll is shown
- **THEN** options 1 to 5 are offered

#### Scenario: Petition
- **WHEN** a petition is shown
- **THEN** a single "Sign" action is offered

#### Scenario: General poll
- **WHEN** a general poll with the options "Pizza", "Sushi" and "Salad" is shown
- **THEN** those three options are offered, and "Sushi" is option 2

#### Scenario: Wrong number of options
- **WHEN** a general poll is defined with one option, or with seven
- **THEN** it is rejected

### Requirement: Daily mood check
The system SHALL provide exactly one mood poll per company per calendar day in the app's timezone, America/Argentina/Buenos_Aires, created the first time a member of that company opens the app that day.

#### Scenario: First member of the day
- **WHEN** the first member of the day opens the app
- **THEN** today's mood poll exists

#### Scenario: Second member the same day
- **WHEN** a second member opens the app the same day
- **THEN** they see the same poll

#### Scenario: Two members at the same moment
- **WHEN** two members open the app at the same moment
- **THEN** there is still one mood poll for the day

#### Scenario: Late evening in Buenos Aires
- **WHEN** a member opens the app at 23:30 on 7 December in Buenos Aires, which is 02:30 on 8 December in UTC
- **THEN** the mood poll is the one for 7 December

### Requirement: Sample petition
The system SHALL ensure each company has one sample petition from its first use.

#### Scenario: New company
- **WHEN** the first member of a new company opens the app
- **THEN** a sample petition exists for that company

#### Scenario: Company that already has it
- **WHEN** a member of a company that already has a petition opens the app
- **THEN** no second sample petition is created

### Requirement: Polls are read-only for clients
The system SHALL NOT let clients create, change or delete polls directly. A signed-in person SHALL be able to trigger the creation of the default polls for their own company only.

#### Scenario: Direct write
- **WHEN** a member tries to insert, edit or delete a poll
- **THEN** it is rejected

#### Scenario: Default polls for another company
- **WHEN** a signed-in person asks for the default polls of another company to be created
- **THEN** it is rejected

### Requirement: Poll list
The app SHALL list today's mood check first and then the company's petitions and general polls, newest first. Mood checks of other days SHALL NOT be listed, and a person SHALL see only the polls of their own company.

#### Scenario: Order
- **WHEN** a member opens the app
- **THEN** today's mood check is the first card

#### Scenario: Yesterday's mood check
- **WHEN** a company has a mood poll for yesterday and one for today
- **THEN** only today's is listed

#### Scenario: Another company's polls
- **WHEN** a person from acme.com opens the app
- **THEN** only acme.com polls are listed
