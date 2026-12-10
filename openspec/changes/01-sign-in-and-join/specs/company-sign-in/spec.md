## Purpose
Lets a person show that they hold an email address at a company, with no integration with that company, and limits everything they can read to that company's data.

## ADDED Requirements

### Requirement: Google sign-in
The app SHALL let a person sign in with a Google account and SHALL treat the lower-cased domain of their email address, the part after the last @, as their company.

#### Scenario: Company from the email
- **WHEN** ana@acme.com signs in
- **THEN** the app shows her company as acme.com

#### Scenario: Capital letters in the email
- **WHEN** Ana@ACME.com signs in
- **THEN** her company is acme.com, the same as for ana@acme.com

#### Scenario: Reload
- **WHEN** a signed-in person reloads the page
- **THEN** they are still signed in

#### Scenario: Sign-out
- **WHEN** a person signs out
- **THEN** no company data is visible

### Requirement: Verified emails only
The system SHALL accept only sign-in methods that verify the email address. Sign-up with an email and a password and anonymous sign-in MUST stay off, and a session whose token has no email MUST be treated as having no company.

#### Scenario: Email and password sign-up
- **WHEN** someone tries to sign up with an email and a password
- **THEN** the attempt is rejected

#### Scenario: Anonymous sign-in
- **WHEN** someone tries to sign in anonymously
- **THEN** the attempt is rejected

#### Scenario: Token without an email
- **WHEN** a request carries a session whose token has no email
- **THEN** it reads no rows and cannot join any company

### Requirement: Company-scoped data
A signed-in person SHALL be able to read only the data of their own company, and a request with no session SHALL read nothing. The company MUST be taken from the session's token, never from a value the client sends. This rule applies to every table that holds company data.

#### Scenario: Own company
- **WHEN** a person from acme.com requests the member list
- **THEN** only acme.com members are returned

#### Scenario: Another company
- **WHEN** a person from another company requests the member list
- **THEN** no acme.com member is returned

#### Scenario: No session
- **WHEN** a request carries no session
- **THEN** no rows are returned
