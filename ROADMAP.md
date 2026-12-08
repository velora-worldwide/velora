# VELORA — Roadmap

## Phase 0 — Foundation (first)
- [ ] Create the GitHub repo (`velora`) and confirm who has access
- [ ] Scaffold Next.js + TypeScript + Tailwind
- [ ] Dark Glassmorphism design system: colors, glass card, buttons, layout shell (sidebar + topbar)
- [x] Supabase project created; database schema v1 applied (tables + Row Level Security)
- [x] Supabase auth: email + password live; social sign-in (GitHub only) code added — the provider still needs activating in the Supabase dashboard (OAuth client ID/secret + redirect URL) before it works live
- [ ] Deploy a "coming soon / dashboard shell" build to Vercel

## Phase 1 — Productivity Hub

### Accounts & entry (done)
- [x] **Three entry types** — Demo (tutorial workspace with sample data, no sign-up), Regular (personal account), Organization (business account with team features)
- [x] **Sign-in** — Supabase Auth accounts with email + password; sign out; per-account workspaces (Demo stays local)
- [x] **Verification alerts + resend** — sign-up (Regular and Organization) and sign-in with an unverified email show a prominent "Verification email sent" alert panel naming the exact address, with confirm-then-sign-in steps and a "Resend verification email" button (30s cooldown); GitHub sign-in shows a pre-redirect heads-up, and OAuth bounce-back errors in the URL surface as an alert on the Welcome screen
- [x] **Real accounts start EMPTY** — no sample tasks/projects/goals/habits; seed data exists only in the Demo
- [x] **Demo tour** — Dashboard checklist that completes from real actions (add/complete a task, habit check-off, focus session)
- [x] **2-Step Verification** — Supabase MFA (authenticator-app TOTP, QR code + secret, challenge at sign-in), plus change password and a password strength meter. Note: Supabase MFA has no recovery codes
- [x] **Supabase migration** — accounts on Supabase Auth (with email-confirmation sign-up flow); account data (projects, tasks, goals, milestones, habits, check-ins, focus sessions, notes) loads from and writes through to Supabase tables under Row Level Security; Demo unchanged and fully local
- [x] **Social sign-in & connected accounts** — "Continue with GitHub" on the Welcome screen (Supabase OAuth, redirect back to the app; new social users default to Regular with the provider's name) and Settings → Connected accounts to link/unlink GitHub on an existing account. Code side done — provider activation (client ID/secret) and "Allow manual linking" happen in the Supabase dashboard. Google and Discord sign-in were removed by owner decision on Dec 7
- [ ] Later: email/SMS codes, Vercel env vars at deploy time

Build order (each one finished before the next starts):
1. [x] **Dashboard** — shell with widgets wired to real data as modules land
2. [x] **Tasks** — CRUD, priorities, due dates, complete/reopen
3. [x] **Projects** — create projects, attach tasks, progress bar from completed tasks; grid + detail view, archive/delete
4. [x] **Calendar** — month view showing tasks by due date, day agenda, chips toggle complete in place
5. [x] **Goals** — goals + milestones (add/check/delete), progress rings
6. [x] **Habits** — daily check-ins, streaks, last-7-days strip
7. [x] **Focus Mode** — timestamp-based Pomodoro timer (15/25/50/custom) linked to a task, session log + history
8. [x] **Notes** — card grid (pinned first, then recently updated), title/body search, in-page editor that saves as you type, Dashboard "Recent notes" card; demo seeds 2 sample notes, real accounts start empty. Data: Supabase `notes` table + RLS — run the appended Notes section of docs/supabase-schema.sql on the live project
- [x] **Topbar search** — live dropdown across tasks, projects, goals, habits, notes

## Phase 2+ — Later hubs (not started)
Ideas only: Notes Hub, Finance Hub, Health Hub, Community, AI assistant. Each gets its own plan when Phase 1 is solid.

## Rules we build by
- Ship small, ship working: every step leaves the app deployable.
- One module at a time.
- Design system first — every screen uses the same glass components.
