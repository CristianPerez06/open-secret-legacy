## MODIFIED Requirements

### Requirement: Voter feedback
The app SHALL tell the member while their vote is being sent, SHALL confirm an accepted vote with the option they chose and a line saying nobody can tell the vote was theirs, and SHALL remember the choice in that browser only.

#### Scenario: Sending
- **WHEN** a member presses an option
- **THEN** the card says "Sending your vote…" until the answer arrives

#### Scenario: Vote accepted
- **WHEN** a vote is accepted
- **THEN** the poll card shows "You voted" with the option, and "Your vote is in. Nobody can tell it was yours, not even us."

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
- **THEN** the card shows a short plain message and the vote controls stay enabled
