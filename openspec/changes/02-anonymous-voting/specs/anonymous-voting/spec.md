## Purpose
Lets a member cast exactly one vote per poll that nobody can link to them, including whoever runs the database: the only credential of a vote is a zero-knowledge proof that it comes from one of the company's members.

## ADDED Requirements

### Requirement: A vote is a proof
To vote, the app SHALL generate in the browser a zero-knowledge proof that the voter is one of the company's members, bound to the chosen option and to the poll. The app SHALL NOT offer to vote while the company has fewer than five members.

#### Scenario: Voting on the mood check
- **WHEN** a member picks option 4 on today's mood check
- **THEN** a proof is generated locally and the app shows that it is working until the proof is ready

#### Scenario: Fewer than five members
- **WHEN** the company has 4 members
- **THEN** the vote controls are disabled

### Requirement: No session travels with a vote
The vote request SHALL carry no session token, cookie or other account identifier, and the vote endpoint SHALL NOT let a browser attach one.

#### Scenario: A signed-in member votes
- **WHEN** a signed-in member votes
- **THEN** the request has no `Authorization` header, no `apikey` header and no cookies

#### Scenario: A page tries to attach a session
- **WHEN** a page tries to send the vote request with an `Authorization` header
- **THEN** the browser refuses to send it, because the endpoint does not allow that header

### Requirement: A valid vote is stored
The system SHALL store a vote when its proof is valid, was made against the first N members of the poll's company for some N of at least five, and names a valid option of an open poll. The vote request SHALL state N. On success the answer SHALL be `{ ok: true }`.

#### Scenario: Valid vote
- **WHEN** a member of acme.com sends a valid proof for option 4 of today's mood check
- **THEN** the vote is stored and the answer is `{ ok: true }`

#### Scenario: Members joined in the meantime
- **WHEN** two more people join after the voter fetched the member list and before the vote arrives
- **THEN** the vote is still stored

#### Scenario: Late joiner
- **WHEN** a person joins after a poll was created
- **THEN** they can vote on it

### Requirement: Votes for the wrong poll or option are rejected
The system SHALL reject a vote for a poll that does not exist, a vote whose proof is bound to another poll, and a vote for an option the poll does not have, and SHALL store nothing.

#### Scenario: Proof made for another poll
- **WHEN** a proof made for poll A is sent as a vote for poll B
- **THEN** the answer is `scope_mismatch`

#### Scenario: Option the poll does not have
- **WHEN** a proof carries option 7 for a mood poll
- **THEN** the answer is `invalid_option`

#### Scenario: Unknown poll
- **WHEN** a vote names a poll that does not exist
- **THEN** the answer is `poll_not_found`

### Requirement: Votes from outside the group are rejected
The system SHALL reject a vote whose proof was not made against the first N members of the poll's company, whose N is below five, or whose proof does not verify.

#### Scenario: Made-up group
- **WHEN** a proof is made against a made-up group
- **THEN** the answer is `root_mismatch`

#### Scenario: More members than the company has
- **WHEN** the request states an N larger than the number of members of the company
- **THEN** the answer is `root_mismatch`

#### Scenario: Proof altered after it was generated
- **WHEN** the option inside a proof is altered after it was generated
- **THEN** the answer is `invalid_proof`

#### Scenario: Group too small
- **WHEN** the group used has fewer than five members
- **THEN** the answer is `group_too_small`

### Requirement: Closed polls reject votes
The system SHALL accept votes for a mood poll only on that poll's day in the app's timezone. Petitions and general polls SHALL stay open.

#### Scenario: Yesterday's mood poll
- **WHEN** a vote arrives for yesterday's mood poll
- **THEN** the answer is `poll_closed`

#### Scenario: Old petition
- **WHEN** a vote arrives for a petition created days ago
- **THEN** it is accepted

### Requirement: One vote per member per poll
The system SHALL reject a second vote by the same member on the same poll without learning who the member is. Every number in a vote MUST be written in plain decimal digits with no leading zero, so that one vote cannot be sent twice under two spellings.

#### Scenario: Second vote on the same poll
- **WHEN** a member who already voted on a poll votes on it again, for any option
- **THEN** the answer is `already_voted` and the first vote stands

#### Scenario: Another poll
- **WHEN** the same member votes on a different poll
- **THEN** the vote is accepted

#### Scenario: The same vote twice at the same moment
- **WHEN** two requests with the same member's vote arrive at the same moment
- **THEN** exactly one vote is stored

#### Scenario: The same vote with its nullifier rewritten
- **WHEN** a member who already voted sends their proof again with the nullifier written with a leading zero or in hexadecimal
- **THEN** the answer is `invalid_request` and nothing is stored

### Requirement: Nothing identifying is stored
A stored vote SHALL contain only the poll, the option, the nullifier, the group size, the group root and the proof. Anything else in the request MUST be dropped, and the function SHALL NOT log request content.

#### Scenario: Stored row
- **WHEN** a vote is stored
- **THEN** its row has no user id, email, timestamp, IP address or user agent

#### Scenario: Extra fields in the request
- **WHEN** a vote request carries extra fields, in its body or inside the proof
- **THEN** those fields are not stored

### Requirement: Votes are immutable for clients
The system SHALL NOT let clients insert, change or delete votes directly.

#### Scenario: Direct insert
- **WHEN** a signed-in member tries to insert a vote row directly
- **THEN** it is rejected

#### Scenario: Update or delete
- **WHEN** a signed-in member tries to change or delete a vote
- **THEN** it is rejected

### Requirement: Rejections name their reason
A rejected vote request SHALL store nothing and SHALL answer `{ "error": <code> }` for the first check that fails, in this order: `invalid_request` (400), `poll_not_found` (404), `poll_closed` (409), `scope_mismatch` (400), `invalid_option` (400), `group_too_small` (409), `root_mismatch` (409), `invalid_proof` (400), `already_voted` (409). An unexpected failure SHALL answer `server_error` (500).

#### Scenario: Malformed request
- **WHEN** the body is not `{ pollId, groupSize, proof }` with the expected types
- **THEN** the answer is 400 with `invalid_request`

#### Scenario: Two things wrong at once
- **WHEN** a proof is bound to another poll and also names an option the poll does not have
- **THEN** the answer is `scope_mismatch`, the first of the two checks

### Requirement: Voter feedback
The app SHALL tell the member that their vote was counted and which option they chose, remembering it in that browser only.

#### Scenario: Vote accepted
- **WHEN** a vote is accepted
- **THEN** the poll card shows "You voted" with the option

#### Scenario: After a reload
- **WHEN** a member who voted reloads the page in the same browser
- **THEN** the card still shows "You voted" with the option

#### Scenario: Already voted
- **WHEN** the answer is `already_voted`
- **THEN** the card shows that they had already voted

#### Scenario: Member list changed
- **WHEN** the answer is `root_mismatch`
- **THEN** the app fetches the member list again and retries once

#### Scenario: Any other rejection
- **WHEN** the answer is any other error
- **THEN** the card shows a short message and the vote controls stay enabled
