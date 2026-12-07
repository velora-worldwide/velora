# VELORA — Design System

**Style:** Dark Glassmorphism — black & silver, modern, clean, professional.

## Colors
- Background: near-black `#0a0a0b` to `#101014` (very subtle vertical gradient, maybe a faint silver glow top-left)
- Glass panel: white at 4–8% opacity (`rgba(255,255,255,0.05)`) with `backdrop-blur`
- Borders: white at 10–14% opacity, 1px
- Text primary: `#f5f5f7` (soft white)
- Text secondary: silver `#a1a1aa`
- Accent: silver gradient (`#e5e5e5` → `#8e8e93`) — used sparingly for primary buttons and highlights
- Status colors (muted, desaturated so they fit the silver theme): green for done, amber for due soon, red for overdue

## Shape & depth
- Radius: 16–20px on cards, 12px on buttons/inputs
- Shadow: soft, deep (`0 8px 32px rgba(0,0,0,0.45)`)
- Blur: `backdrop-filter: blur(14px)` on panels over the gradient background

## Typography
- Font: Inter (or system sans) — clean and professional
- Headings: semibold, tight tracking; body: regular, relaxed line height

## Layout
- Left sidebar (glass): logo "VELORA", nav — Dashboard, Tasks, Projects, Calendar, Goals, Habits, Focus Mode
- Topbar: search, date, user avatar
- Content: grid of glass cards; generous spacing, nothing cramped

## Components (build once, reuse everywhere)
`GlassCard`, `Sidebar`, `Topbar`, `PrimaryButton` (silver), `GhostButton`, `Input`, `Badge`, `ProgressRing`, `EmptyState`

## Don'ts
- No bright rainbow colors; no pure flat black cards without the glass effect
- No cluttered screens — if it doesn't earn its place, it goes
