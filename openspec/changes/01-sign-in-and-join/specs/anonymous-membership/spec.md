## Purpose
Makes a signed-in person a member of their company's group, with no join step, using a secret identity that stays in their browser, and keeps the ordered, append-only list of public commitments that anonymous votes are later checked against.

## ADDED Requirements

### Requirement: The identity stays in the browser
The app SHALL create the member's identity in the browser, SHALL keep it only in that browser's local storage, and SHALL never transmit it.

#### Scenario: Joining on first sign-in
- **WHEN** a person whose account has no commitment signs in
- **THEN** the app joins automatically, with no button to press, and the commitment is the only identity-derived value sent to the server

#### Scenario: Reload
- **WHEN** a member reloads the page
- **THEN** the same identity is restored and they are still joined

#### Scenario: Signing in again in the same browser
- **WHEN** a member signs out and signs in again with the same account in the same browser
- **THEN** the same identity is restored and they are still joined

### Requirement: One commitment per account
The system SHALL accept exactly one commitment per signed-in account, recorded for that account and for that account's own company. The app SHALL tell a person whose account joined from another browser that voting is tied to that browser, and SHALL still show them the company's polls and results, without the vote buttons.

#### Scenario: Account already joined, opened in another browser
- **WHEN** a person whose account already joined opens the app in another browser
- **THEN** the app does not join again and explains that voting is tied to the browser they joined from
- **AND** it shows the polls, their results and Verify, with no vote buttons

#### Scenario: Second commitment for the same account
- **WHEN** a second commitment is submitted for an account that already has one
- **THEN** it is rejected

#### Scenario: Commitment for another company
- **WHEN** a person tries to publish a commitment for another company
- **THEN** it is rejected

#### Scenario: Commitment in another account's name
- **WHEN** a person tries to publish a commitment in the name of another account
- **THEN** it is rejected

### Requirement: Saved before published
The app SHALL store the identity locally before publishing its commitment and SHALL discard it when the commitment was not published.

#### Scenario: Publishing is rejected
- **WHEN** the server rejects the commitment
- **THEN** no identity remains in local storage, and the app shows the error with a way to try again

#### Scenario: The answer is lost
- **WHEN** the commitment is stored but the answer never reaches the browser
- **THEN** the identity is kept and the person is shown as joined

#### Scenario: Leftover identity
- **WHEN** the app starts with a stored identity and the account has no commitment
- **THEN** the stored identity is removed and the app joins again automatically with a new identity

### Requirement: Append-only member list
The system SHALL expose a company's commitments in join order and SHALL NOT let clients change or delete them.

#### Scenario: Join order
- **WHEN** three people of a company join one after another
- **THEN** the member list returns their commitments in that order

#### Scenario: Update or delete
- **WHEN** a member tries to update or delete a commitment
- **THEN** it is rejected

### Requirement: Well-formed commitments
The system SHALL accept a commitment only if it is a positive whole number written in decimal digits with no leading zero, at most 77 digits long, and not already in the list. One unreadable entry would stop every member of that company from building the group.

#### Scenario: Not a positive whole number
- **WHEN** a commitment such as "abc", "0" or "012" is submitted
- **THEN** it is rejected

#### Scenario: Already in the list
- **WHEN** a commitment that is already in the list is submitted
- **THEN** it is rejected

### Requirement: Member count and minimum size
The app SHALL show the company's member count, SHALL update it live, and SHALL say how many more members are needed while there are fewer than five.

#### Scenario: Below the minimum
- **WHEN** the company has 3 members
- **THEN** the app says 2 more members are needed before voting opens

#### Scenario: Fifth member
- **WHEN** a fifth member joins
- **THEN** open screens of that company stop showing the notice without a reload

#### Scenario: Live count
- **WHEN** a person joins
- **THEN** every open screen of that company shows the new member count without a reload
