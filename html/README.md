# VELORA — plain HTML/CSS/JS version

A complete, framework-free copy of the VELORA Productivity Hub app in three
files. No build step, no bundler, no framework — just open it.

## How to run

- **Simplest:** double-click `index.html` (it works over `file://`).
- **Or serve it** from this folder with any static server, e.g.:
  - `npx serve .`
  - `python3 -m http.server 8000` → http://localhost:8000
- It needs internet access for one thing: the Supabase client library, loaded
  from the jsDelivr CDN (`@supabase/supabase-js@2`, UMD build). Everything
  else — styles, logic, logo — is in this folder.

## Files

| File         | What it is                                                        |
| ------------ | ----------------------------------------------------------------- |
| `index.html` | The app shell: loading screen, Welcome gate, sidebar + topbar.    |
| `styles.css` | The full Dark Glassmorphism design system (black & silver).       |
| `app.js`     | All logic: store, auth, every module, search, routing.            |
| `logo.svg`, `logo-mark.svg` | The VELORA logo (copied from the main project).    |

## What works

Everything the main (Next.js) app does:

- **Welcome gate** — Demo / Regular / Organization sign-up cards, email
  sign-in, "Continue with GitHub", password strength meter + show/hide,
  the email-verification alert with a working **Resend** button (30s
  cooldown), an MFA code step for accounts with 2-Step Verification, and
  OAuth bounce-back error alerts.
- **Demo mode** — the same seeded tutorial workspace as the main app,
  stored in your browser's localStorage only. Demo data never touches the
  server. Dashboard includes the 4-step demo tour.
- **Accounts** — real sign-up/sign-in against Supabase Auth. New accounts
  start empty. All data (projects, tasks, goals, milestones, habits,
  check-ins, focus sessions, notes) syncs to the same Supabase tables the
  main app uses.
- **Modules** — Dashboard, Tasks, Notes (in-page editor, saves as you
  type), Projects, Calendar, Goals, Habits, Focus timer, Team
  (Organization/demo), Settings.
- **Settings** — account info, change password, GitHub link/unlink under
  Connected accounts, and 2-Step Verification (authenticator-app TOTP with
  QR code + secret, Supabase MFA).
- **Topbar search** — live dropdown across tasks, notes, projects, goals
  and habits; picking a result jumps to that module.
- **Hash routing** — `#/dashboard`, `#/tasks`, `#/notes`, `#/projects`,
  `#/calendar`, `#/goals`, `#/habits`, `#/focus`, `#/team`, `#/settings`.

## Same backend as the main app

This version talks to the **same Supabase project** as the Next.js app
(`fyllobctzyxmsfyjlubw`), with the same public URL + anon key hardcoded in
`app.js`. An account created here signs in there too, and vice versa — the
data is shared. The anon key is a public client key; row-level security on
the tables is what protects each account's data.

Notes:

- Social sign-in is **GitHub only**, matching the main app. (Google and
  Discord were removed from the app by decision; they may still be switched
  on inside the Supabase dashboard, but neither app offers them.)
- Auth uses the PKCE flow here (the Next app uses the default flow) so that
  email-confirmation and OAuth returns work cleanly with hash routing and
  `file://` pages.
- If account-mode **Notes** fail to sync, the `notes` table SQL in
  `../docs/supabase-schema.sql` still needs to be run once in the live
  Supabase project (demo notes work regardless — they're local).
