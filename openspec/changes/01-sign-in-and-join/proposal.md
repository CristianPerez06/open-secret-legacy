## Why

Before anyone can vote, OpenSecret needs two things: a way to know that a person belongs to a company without integrating with that company, and a secret identity for each member that never leaves their browser. Every later change builds on the member list this one creates, because a vote is a proof of belonging to that list.

## What Changes

- A new Next.js project (the repository has no code yet): app shell, Supabase client, environment variables and a first deploy.
- Sign-in with Google through Supabase Auth. The company is the lower-cased domain of the email, so no company has to set anything up.
- A `members` table with row-level security and a `jwt_domain()` helper: a person reads and joins only their own company.
- Joining, automatic on sign-in with no button: the browser creates a Semaphore identity, keeps it in local storage and publishes only its commitment. One commitment per account.
- The member count, updated live through Supabase Realtime, with a notice while the company has fewer than five members.

## Capabilities

### New Capabilities
- `company-sign-in`: signing in with a verified email, taking the company from its domain, and limiting what a person can read to their own company.
- `anonymous-membership`: creating the secret identity in the browser, publishing its commitment once per account, and keeping the ordered, append-only member list.

### Modified Capabilities

## Impact

- New dependencies: `next`, `react`, `react-dom`, `@supabase/supabase-js` and `@semaphore-protocol/core`; `typescript`, `vitest` and `tsx` for development.
- Supabase project: Google as the only sign-in method, the redirect URLs, the SQL in `supabase/schema.sql`, and the `members` table in the Realtime publication.
- Google Cloud: an OAuth client and a consent screen open to any Google account.
- Vercel: the project and its two public environment variables, and a static `/privacy` page, which Google requires before the OAuth app can leave testing.
- Any Google account can sign in, so gmail.com counts as a company. That is intended for the demo.
