## 1. Services (by hand; before the day if the rules allow it)

- [ ] 1.1 In Google Cloud, create a web OAuth client whose redirect URI is the Supabase project's callback (`https://<project-ref>.supabase.co/auth/v1/callback`) and a consent screen that any Google account can use. Leave it in "Testing" with the team's accounts as test users until task 2.3; verify that a listed test user reaches the consent screen.
- [ ] 1.2 In the Supabase project, turn the Google provider on with that client, turn the Email provider and anonymous sign-ins off, and set the Site URL and the redirect URLs for `http://localhost:3000` and the Vercel link. Verify that Google is the only enabled provider in the Auth settings.

## 2. Project

- [x] 2.1 Write the base project by hand as design.md says (Next.js 16 App Router, strict TypeScript, pnpm, `"type": "module"`, alias `@/*`, a minimal client page, vitest, tsx, and the scripts `dev`, `build`, `start`, `typecheck`, `test`), with `.env.example` naming `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `.env.local` git-ignored. Verify that `pnpm typecheck`, `pnpm build` and `pnpm test` (with one trivial test) pass.
- [ ] 2.2 Add `app/privacy/page.tsx` with the text design.md describes, and a "Privacy" link on the signed-out screen. Deploy the app to Vercel with the two public variables. Verify that the Vercel link and `/privacy` load.
- [ ] 2.3 In Google Cloud, set the consent screen's homepage to the Vercel link, its privacy policy to `<vercel link>/privacy` and its authorized domain to the Vercel host, add the Vercel link to the client's JavaScript origins and to Supabase's redirect URLs, and publish the app. Verify that the status is "In production" and that a Google account that is not a listed test user reaches the consent screen.

## 3. Database

- [x] 3.1 Create `supabase/schema.sql` with the SQL of design.md and run it twice in the SQL editor. Verify that the second run gives no error and that `members` shows row-level security enabled.
- [x] 3.2 Check the access rules in the SQL editor, inside a transaction that is rolled back, using `set local role authenticated` and `set local request.jwt.claims` for made-up users. Verify that a user of another company reads zero members; an insert that names another `domain` or `user_id` is refused; an update and a delete are refused; the commitments 'abc' and '012' are refused; and a token with no email reads zero rows.

## 4. Sign-in

- [x] 4.1 Create `lib/supabase.ts` and `lib/company.ts` with `domainOf(email)`. Verify with vitest that `ana@acme.com` and `Ana@ACME.com` give `acme.com` and that a text with no @ gives null.
- [x] 4.2 Build the signed-out screen, the sign-in with Google and the sign-out. Verify by hand: signing in shows the company; a reload keeps the session; signing out hides the company and the member count.
- [ ] 4.3 Write `spike/auth-closed.ts`, which tries an email-and-password sign-up and an anonymous sign-in against the project. Verify with `pnpm tsx spike/auth-closed.ts` that both are refused.

## 5. Joining

- [x] 5.1 Create `supabase/functions/cast-vote/protocol.ts` with `MIN_GROUP_SIZE`, `lib/protocol.ts` re-exporting it, `lib/identity.ts`, and `lib/membership.ts` with `resolveMembership`, `membersNeeded` and `join`. Verify with vitest: a saved identity is restored with the same commitment; two user ids do not share an identity; the four rows of the state table in design.md; `membersNeeded(3)` is 2 and `membersNeeded(5)` is 0; and the four outcomes of `join` with fake database calls (stored, rejected, answer lost but stored, answer lost and not stored).
- [x] 5.2 Build the panels of the signed-in screen and join automatically on sign-in (no join button). Verify by hand: signing in for the first time shows the polls with no join step; the body of the join request holds only `commitment`; a reload stays joined; signing out and in again stays joined; the same account in another browser gets the explanation and sees the polls and results with no vote buttons.
- [ ] 5.3 Verify the failure path by hand: sign in with a new account, go offline before the automatic join finishes (or block the `members` request), and check that an error with "Try again" shows and that local storage holds no `opensecret:identity:` key once the rejection is confirmed; back online, "Try again" joins.

## 6. Member count

- [ ] 6.1 Load the member list, subscribe to new members through Realtime and show the count, with the notice while members are missing. Verify by hand with two browsers signed in to the same company: both show the count rise when the second one joins, with no reload.
