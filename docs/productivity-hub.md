# Productivity Hub — Spec v1

**Status: all Phase 1 modules shipped** — Dashboard, Tasks, Projects, Calendar, Goals, Habits, and Focus Mode are fully functional (demo mode uses local sample data; signed-in accounts sync to Supabase). Topbar search is live across tasks, projects, goals, and habits.

Data model (Supabase / Postgres). Every table has `id`, `user_id`, `created_at`.

## Tasks
- `title`, `notes`, `priority` (low/medium/high), `due_date`, `completed` (bool), `project_id` (nullable), `list` (inbox/work/personal…)
- Screens: list view grouped by Today / Upcoming / Done; quick-add box at top

## Projects
- `name`, `description`, `color` (from a small silver-friendly palette), `archived`
- Progress = completed tasks ÷ total tasks in the project
- Screens: project grid (glass cards), project detail with its tasks

## Calendar
- Month + week views; shows tasks by `due_date` (and later, events)
- Click a day → that day's tasks

## Goals
- `title`, `description`, `target_date`; milestones: `title`, `done`
- Progress = done milestones ÷ total

## Habits
- `name`, `frequency` (daily / weekdays / custom)
- Check-ins table: `habit_id`, `date`, `done`
- Streak = consecutive days done; weekly grid Mon–Sun

## Focus Mode
- Pick a task → timer (25/50/custom minutes), pause/resume, finish early
- Sessions table: `task_id`, `started_at`, `minutes`, `completed`
- Full-screen glass view, big timer, minimal everything else

## Dashboard widgets
- Greeting + date
- Today's tasks (top 5)
- Active projects with progress
- Mini calendar (this week)
- Goals progress rings
- Habits today (checkboxes inline)
- "Start Focus" card

## Auth
- Supabase Auth: email/password + Google. Every user sees only their own data (Row Level Security on all tables).
