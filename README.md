<p align="center">
  <img src="logo.svg" alt="VELORA" width="240" />
</p>

# VELORA

**An All-in-One Super Platform** — different digital tools and services, brought together in one place, built professionally for users around the world.

## Vision

One platform, many tools. Instead of jumping between separate apps for tasks, projects, planning, and focus, VELORA puts them in a single, beautiful workspace.

## Build strategy

We do **not** build everything at once. VELORA grows step by step, one hub at a time, each hub shipped properly before the next begins.

## Phase 1 — Productivity Hub

| Module | What it does |
|---|---|
| **Dashboard** | Your home screen: today's tasks, active projects, calendar snapshot, goals progress, habits streaks, and a "start focus" entry — all at a glance. |
| **Tasks** | To-dos with priorities, due dates, and lists. |
| **Projects** | Group tasks into projects with progress tracking. |
| **Calendar** | See tasks and events on a calendar view. |
| **Goals** | Long-term goals broken into milestones. |
| **Habits** | Daily habits with streaks and a weekly grid. |
| **Focus Mode** | A distraction-free timer (Pomodoro-style) tied to a task. |

Later phases (ideas, not yet planned): Notes, Finance, Health, Community, AI tools — one at a time.

## Design

**Dark Glassmorphism** — black and silver, frosted-glass panels, soft borders, subtle blur, modern, clean, professional. See `DESIGN.md`.

## Tech stack (proposed)

- **Next.js + TypeScript** (App Router) — one codebase for web app + API
- **Tailwind CSS** — styling, glass utilities
- **Supabase** — database (Postgres), auth, realtime
- **Vercel** — hosting/deploy (the team already ships there)

## Team

VELORA is a team project and stands on its own as its own business — it is not under Al-Islam MD. Dawud Ehtasham is taking the first start — repo setup, design system, and the Productivity Hub foundation.

## Repo layout (proposed)

```
velora/
  app/            Next.js routes (dashboard, tasks, projects, calendar, goals, habits, focus)
  components/     Shared UI (glass card, sidebar, buttons…)
  lib/            Helpers, Supabase client, utilities
  public/         Static assets
  docs/           Specs and notes
```
