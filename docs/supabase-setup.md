# Supabase project setup

The steps to create and configure the Supabase project before applying change 01. They cover
change 01 tasks 1.1 and 1.2 and prepare everything later changes expect from the project
(keys, Realtime, the Edge Function). Tick each box as you go.

Values you will collect along the way:

| Value | Where it comes from | Used for |
| --- | --- | --- |
| Project ref | Step 1 | Callback URL, CLI deploys |
| Project URL `https://<project-ref>.supabase.co` | Step 1 | `NEXT_PUBLIC_SUPABASE_URL` |
| Publishable key `sb_publishable_…` | Step 2 | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Secret key `sb_secret_…` | Step 2 | `SUPABASE_SECRET_KEY` (seed and test scripts only) |
| Google client ID and secret | Step 3 | The Supabase Google provider |
| Vercel link | Change 01 task 2.2 | Redirect URLs, Google origins |

## 1. Create the project

- [ ] In the Supabase dashboard, create a project named `opensecret` (or reuse the existing
      one: see "Reusing the existing project" at the end).
- [ ] Region: **South America (São Paulo)**. The app's timezone is
      `America/Argentina/Buenos_Aires`, and the users and the Vercel deploy are closest to it.
- [ ] Save the database password in a password manager. The app never uses it, but the CLI
      may ask for it.
- [ ] Keep the **Data API** on. `supabase/schema.sql` sets the table privileges itself, so the
      "expose new tables automatically" option does not matter.
- [ ] Write down the project ref (the subdomain of the project URL).

## 2. Keys and `.env.local`

- [ ] In **Project Settings → API Keys**, copy the publishable key and the default secret key.
      Use the new `sb_publishable_` / `sb_secret_` keys, not the legacy `anon` / `service_role`.
- [ ] Once the project folder exists (change 01 task 2.1), create `.env.local` from
      `.env.example` with:
      ```
      NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
      SUPABASE_SECRET_KEY=sb_secret_...
      ```
- [ ] Check that `.env.local` is git-ignored. The secret key never goes to Vercel or the browser.

## 3. Google OAuth client (change 01 task 1.1)

A regular Gmail account is enough, and no billing account is needed.

- [ ] Go to https://console.cloud.google.com and sign in. Accept the terms; skip the free
      trial and billing offer.
- [ ] Project picker at the top → **New project** → name it `opensecret` → **Create**, and
      select it.
- [ ] **APIs & Services → OAuth consent screen** (or **Google Auth Platform**) → **Get started**:
      app name "OpenSecret", your Gmail as support email, audience **External**, your Gmail as
      contact, accept the policy, **Create**. ("Internal" is not offered for a personal Gmail.)
- [ ] **Data Access**: add nothing, or only `openid`, `.../auth/userinfo.email` and
      `.../auth/userinfo.profile`. Do not upload a logo: that triggers Google's review.
- [ ] **Clients → Create client** (or **Credentials → Create credentials → OAuth client ID**),
      type **Web application**, name `OpenSecret web`:
  - Authorized JavaScript origins: `http://localhost:3000`, and the Vercel link once it exists.
  - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
- [ ] Press **Create** and copy the **Client ID** and **Client secret** into a password
      manager right away. Recent consoles show the secret only once.
- [ ] **Audience → Test users**: add your Google account and the team's. Leave the app in
      "Testing" for now: only these accounts can sign in, which is enough to build.
- [ ] After the first Vercel deploy (change 01 tasks 2.2 and 2.3): set the homepage to the
      Vercel link, the privacy policy to `<vercel link>/privacy` and the authorized domain to the
      Vercel host, then **Audience → Publish app**. The status must read **In production**
      before the demo, or the room cannot sign in.

## 4. Authentication settings (change 01 task 1.2)

In the Supabase dashboard, **Authentication**:

- [ ] **Sign In / Providers → Google**: on, with the client ID and secret from step 3.
- [ ] **Sign In / Providers → Email**: off.
- [ ] **Sign In / Providers → Anonymous sign-ins**: off.
- [ ] **Allow new users to sign up**: on. The setting is project-wide, and with it off a
      first-time Google user cannot create an account.
- [ ] **URL Configuration → Site URL**: the Vercel link (use `http://localhost:3000` until
      the deploy exists).
- [ ] **URL Configuration → Redirect URLs**: `http://localhost:3000` and the Vercel link. The
      app signs in with `redirectTo: window.location.origin`, so the bare origins are enough.
- [ ] Verify that Google is the only enabled provider.
- [ ] Verify in a private window, with a Google account other than yours, that it reaches the
      consent screen and comes back signed in (once change 01 task 4.2 exists). If Google says
      "Access blocked" or "app not verified", check that the app is "In production" and uses only
      the basic scopes. New settings can take a few minutes to apply.

### If Google does not work: hardcoded accounts

The fallback is the one in change 01's design ("Last resort on the day") and in
`docs/verification.md` ("Testing without Google"):

- [ ] Turn the Email provider on, and **Allow new users to sign up** off, so only accounts
      created with the secret key exist.
- [ ] Create the accounts in **Authentication → Users → Add user** (with "Auto confirm"), or
      with a script using the secret key.
- [ ] Once Google works again: delete those users, turn the Email provider off, and turn
      **Allow new users to sign up** back on.

## 5. Database (during change 01 task 3.1 and change 02 task 1.1)

There is nothing to do here before applying the changes, because `supabase/schema.sql` is
written as part of them. When it exists:

- [ ] Run the whole of `supabase/schema.sql` in the **SQL Editor**, then run it again. The
      second run must give no error.
- [ ] In **Table Editor**, check that `members` (and later `polls` and `votes`) show row-level
      security enabled.
- [ ] In **Database → Publications → supabase_realtime**, check that `members` and `votes`
      are listed. The SQL adds them, so nothing needs to be toggled by hand.

## 6. Tools for the Edge Function (before change 02 task 4.2)

`cast-vote` is deployed with JWT verification off. Supabase's server-side bundler fails on
this function, so it is deployed as one generated file, bundled locally (change 02 design,
"Building and deploying the function"):

- [ ] Install Docker Desktop and make sure it is running when you deploy.
- [ ] Sign in to the CLI with `npx supabase@latest login`.
- [ ] Run `pnpm build:cast-vote`, then deploy from the repo root with
      `npx supabase@latest functions deploy cast-vote --no-verify-jwt --project-ref <project-ref>`.
- [ ] The function reads its secret key from the environment Supabase provides
      (`SUPABASE_SECRET_KEYS`). Do not add secrets by hand.

## 7. Final check

- [ ] Signing in with Google on `http://localhost:3000` returns to the app signed in (after
      change 01 task 4.2).
- [ ] `pnpm tsx spike/auth-closed.ts` shows that email sign-up and anonymous sign-in are both
      refused (change 01 task 4.3).
- [ ] Repeat the sign-in on the Vercel link once it is deployed.

## Reusing the existing project

The earlier run used the project `opensecret` (ref `ihdbbhulivltuqllznhw`), which still holds
the schema, the `example.*` and `gmail.com` seed data, and the tester accounts. To reuse it
instead of creating a new one:

- [ ] Run `truncate public.votes, public.members, public.polls restart identity;` in the SQL
      Editor, or drop the tables if you want change 01 task 3.1 to start from nothing.
- [ ] Delete the `opensecret.tester…@gmail.com` users unless you plan to keep testing without
      Google.
- [ ] Check every setting in step 4 again.
