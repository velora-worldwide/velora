# VELORA — Roadmap

## Phase 0 — Foundation (first)
- [ ] Create the GitHub repo (`velora`) and confirm who has access
- [ ] Scaffold Next.js + TypeScript + Tailwind
- [ ] Dark Glassmorphism design system: colors, glass card, buttons, layout shell (sidebar + topbar)
- [x] Supabase project created; database schema v1 applied (tables + Row Level Security)
- [x] Supabase auth: email + password live; social sign-in (Google / GitHub / Discord) code added — each provider still needs activating in the Supabase dashboard (OAuth client ID/secret + redirect URL) before it works live
- [ ] Deploy a "coming soon / dashboard shell" build to Vercel

## Phase 1 — Productivity Hub

### Accounts & entry (done)
- [x] **Three entry types** — Demo (tutorial workspace with sample data, no sign-up), Regular (personal account), Organization (business account with team features)
- [x] **Sign-in** — Supabase Auth accounts with email + password; sign out; per-account workspaces (Demo stays local)
- [x] **Real accounts start EMPTY** — no sample tasks/projects/goals/habits; seed data exists only in the Demo
- [x] **Demo tour** — Dashboard checklist that completes from real actions (add/complete a task, habit check-off, focus session)
- [x] **2-Step Verification** — Supabase MFA (authenticator-app TOTP, QR code + secret, challenge at sign-in), plus change password and a password strength meter. Note: Supabase MFA has no recovery codes
- [x] **Supabase migration** — accounts on Supabase Auth (with email-confirmation sign-up flow); account data (projects, tasks, goals, milestones, habits, check-ins, focus sessions) loads from and writes through to Supabase tables under Row Level Security; Demo unchanged and fully local
- [x] **Social sign-in & connected accounts** — "Continue with Google / GitHub / Discord" on the Welcome screen (Supabase OAuth, redirect back to the app; new social users default to Regular with the provider's name) and Settings → Connected accounts to link/unlink providers on an existing account. Code side done — provider activation (client ID/secret per provider) and "Allow manual linking" happen in the Supabase dashboard
- [ ] Later: email/SMS codes, Vercel env vars at deploy time

Build order (each one finished before the next starts):
1. [ ] **Dashboard** — shell with widgets wired to real data as modules land
2. [ ] **Tasks** — CRUD, priorities, due dates, complete/reopen
3. [ ] **Projects** — create projects, attach tasks, progress bar from completed tasks
4. [ ] **Calendar** — month/week view showing tasks by due date
5. [ ] **Goals** — goals + milestones, progress %
6. [ ] **Habits** — daily check-ins, streaks, weekly grid
7. [ ] **Focus Mode** — timer linked to a task, session log

## Phase 2+ — Later hubs (not started)
Ideas only: Notes Hub, Finance Hub, Health Hub, Community, AI assistant. Each gets its own plan when Phase 1 is solid.

## Rules we build by
- Ship small, ship working: every step leaves the app deployable.
- One module at a time.
- Design system first — every screen uses the same glass components.
