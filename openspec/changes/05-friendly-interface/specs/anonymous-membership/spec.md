## MODIFIED Requirements

### Requirement: Member count and minimum size
The app SHALL show the company's member count and SHALL update it live. While there are fewer than five members, the app SHALL show a waiting screen in place of the polls that says how many more colleagues need to join before voting opens, with a "Copy invite link" button that copies the app's address. When the fifth member joins, the waiting screen SHALL give way to the polls without a reload.

#### Scenario: Below the minimum
- **WHEN** the company has 3 members
- **THEN** the app says 2 more colleagues need to join before voting opens, shows the "Copy invite link" button, and shows no vote buttons

#### Scenario: Copying the invite link
- **WHEN** a member presses "Copy invite link"
- **THEN** the app's address is copied and the button confirms it with "Link copied"

#### Scenario: Fifth member
- **WHEN** a fifth member joins
- **THEN** open screens of that company replace the waiting screen with the polls without a reload

#### Scenario: Live count
- **WHEN** a person joins
- **THEN** every open screen of that company shows the new member count without a reload
