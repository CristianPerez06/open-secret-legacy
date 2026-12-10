## Purpose
Keeps everything the app shows in everyday words, so a person who does not know how the privacy works can vote, follow results and recover from errors without help.

## ADDED Requirements

### Requirement: No technical terms on screen
Text the app shows by default SHALL NOT use the words proof, identity, commitment, nullifier, Merkle, root, scope, zero-knowledge or proving files. Those terms MAY appear only inside the "What's this?" explanation and the "Show details" section of the count check.

#### Scenario: Vote in progress
- **WHEN** a member's vote is being sent
- **THEN** the card says "Sending your vote…", and on the first vote in that browser it adds that this takes a few seconds, with no mention of files or their size

#### Scenario: Joining
- **WHEN** the app joins a person automatically after sign-in
- **THEN** it says "Getting you set up…"

#### Scenario: Count check details
- **WHEN** a member opens "Show details" after checking the count
- **THEN** the reasons given for invalid votes may use technical terms

### Requirement: Errors say what to do next
Every error the app shows SHALL say in plain words what happened and, when the member can act, what to do next. The app SHALL NOT show raw text from the server, the database or the network library.

#### Scenario: A vote that cannot be counted
- **WHEN** the server rejects a vote as invalid
- **THEN** the card says "Your vote couldn't be counted. Please try again."

#### Scenario: Voting from a browser without the member's key
- **WHEN** a member tries to vote in a browser that does not hold what they joined with
- **THEN** the card says "You can only vote from the browser you first joined with."

#### Scenario: The polls fail to load
- **WHEN** loading the polls fails for any reason
- **THEN** the app shows "We couldn't load the polls." with a "Try again" button, and not the database's error text

#### Scenario: Server error codes
- **WHEN** the server answers with any rejection code
- **THEN** the member sees a plain message for that code and never the code itself

### Requirement: Short message for a browser that cannot vote
When a member's account joined from another browser, the app SHALL explain in one sentence that they vote from the browser they first joined with and can follow the results here.

#### Scenario: Opened in a second browser
- **WHEN** a member whose account joined elsewhere opens the app
- **THEN** one sentence explains it, and the polls are shown read-only
