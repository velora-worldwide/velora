"use client";

/**
 * VELORA — local data layer (Phase 1).
 *
 * A typed client-side store backed by localStorage. It mirrors the data
 * model in docs/productivity-hub.md (Tasks, Projects, Goals + Milestones,
 * Habits + Check-ins, Focus Sessions) so the same shapes can move to
 * Supabase later without changing the UI.
 *
 * Components read/write through the `useVelora()` hook, which is built on
 * React's useSyncExternalStore: one shared state object, replaced (never
 * mutated) on every change, persisted to localStorage on every change.
 *
 * The persisted bucket is per identity (see "store plumbing" below):
 * sample/seed data exists ONLY in the demo workspace; real Demo/Regular/
 * Organization accounts each get their own bucket that starts EMPTY.
 */

import { useSyncExternalStore } from "react";
import {
  getSessionSnapshot,
  subscribeSession,
  type Session,
} from "./auth";

/* ------------------------------------------------------------------ types */

export type Priority = "low" | "medium" | "high";
export type HabitFrequency = "daily" | "weekdays" | "custom";

export interface Task {
  id: string;
  title: string;
  notes: string;
  priority: Priority;
  /** yyyy-mm-dd, or null for no due date */
  dueDate: string | null;
  completed: boolean;
  projectId: string | null;
  list: string;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  archived: boolean;
  createdAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  /** yyyy-mm-dd, or null */
  targetDate: string | null;
  milestones: Milestone[];
  createdAt: string;
}

export interface Habit {
  id: string;
  name: string;
  frequency: HabitFrequency;
  createdAt: string;
}

export interface HabitCheckIn {
  id: string;
  habitId: string;
  /** yyyy-mm-dd */
  date: string;
  done: boolean;
}

export interface FocusSession {
  id: string;
  taskId: string | null;
  /** ISO datetime */
  startedAt: string;
  minutes: number;
  completed: boolean;
  createdAt: string;
}

export interface VeloraState {
  version: number;
  tasks: Task[];
  projects: Project[];
  goals: Goal[];
  habits: Habit[];
  checkIns: HabitCheckIn[];
  focusSessions: FocusSession[];
}

/* ------------------------------------------------------------- date utils */

/** Format a Date as a local yyyy-mm-dd key (no UTC shifting). */
export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** yyyy-mm-dd for today, offset by `offset` days (negative = past). */
export function todayKey(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return dateKey(d);
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/* ------------------------------------------------------------------- ids */

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const nowISO = () => new Date().toISOString();

/* ------------------------------------------------------------ seed data */

/** Silver-friendly project colors (see docs/productivity-hub.md). */
export const PROJECT_COLORS = [
  "#c0c0c8", // silver
  "#7fae8d", // muted green
  "#c9a86a", // muted amber
  "#8ea6c1", // muted steel blue
  "#b08ea6", // muted mauve
];

function seedState(): VeloraState {
  const t = (offset: number) => todayKey(offset);

  const projects: Project[] = [
    {
      id: uid(),
      name: "VELORA — Productivity Hub",
      description: "Build Phase 1 of the VELORA super platform.",
      color: PROJECT_COLORS[0],
      archived: false,
      createdAt: nowISO(),
    },
    {
      id: uid(),
      name: "Al-Islam MD Website",
      description: "Client and business website work.",
      color: PROJECT_COLORS[3],
      archived: false,
      createdAt: nowISO(),
    },
    {
      id: uid(),
      name: "Home & Family",
      description: "Everyday life admin.",
      color: PROJECT_COLORS[1],
      archived: false,
      createdAt: nowISO(),
    },
  ];
  const [velora, website, home] = projects;

  const tasks: Task[] = [
    {
      id: uid(),
      title: "Review the VELORA roadmap",
      notes: "",
      priority: "high",
      dueDate: t(0),
      completed: false,
      projectId: velora.id,
      list: "work",
      createdAt: nowISO(),
    },
    {
      id: uid(),
      title: "Sketch the Tasks page layout",
      notes: "",
      priority: "medium",
      dueDate: t(0),
      completed: false,
      projectId: velora.id,
      list: "work",
      createdAt: nowISO(),
    },
    {
      id: uid(),
      title: "Reply to client emails",
      notes: "",
      priority: "medium",
      dueDate: t(-1),
      completed: false,
      projectId: website.id,
      list: "work",
      createdAt: nowISO(),
    },
    {
      id: uid(),
      title: "Update portfolio screenshots",
      notes: "",
      priority: "low",
      dueDate: t(2),
      completed: false,
      projectId: website.id,
      list: "work",
      createdAt: nowISO(),
    },
    {
      id: uid(),
      title: "Book dentist appointment",
      notes: "",
      priority: "low",
      dueDate: t(1),
      completed: false,
      projectId: home.id,
      list: "personal",
      createdAt: nowISO(),
    },
    {
      id: uid(),
      title: "Read 20 pages of current book",
      notes: "",
      priority: "medium",
      dueDate: null,
      completed: false,
      projectId: null,
      list: "personal",
      createdAt: nowISO(),
    },
    {
      id: uid(),
      title: "Set up the VELORA GitHub repo",
      notes: "",
      priority: "high",
      dueDate: t(-2),
      completed: true,
      projectId: velora.id,
      list: "work",
      createdAt: nowISO(),
    },
  ];

  const goals: Goal[] = [
    {
      id: uid(),
      title: "Launch VELORA Phase 1",
      description: "Ship the Productivity Hub: Dashboard, Tasks, Projects, Calendar, Goals, Habits, Focus Mode.",
      targetDate: t(45),
      milestones: [
        { id: uid(), title: "Phase 0 foundation builds cleanly", done: true },
        { id: uid(), title: "Tasks module complete", done: false },
        { id: uid(), title: "All Phase 1 modules shipped", done: false },
        { id: uid(), title: "Deploy to Vercel", done: false },
      ],
      createdAt: nowISO(),
    },
    {
      id: uid(),
      title: "Read 12 books this year",
      description: "One book a month, mixed topics.",
      targetDate: t(120),
      milestones: [
        { id: uid(), title: "Book 1 finished", done: true },
        { id: uid(), title: "Book 2 finished", done: true },
        { id: uid(), title: "Book 3 finished", done: false },
      ],
      createdAt: nowISO(),
    },
  ];

  const habits: Habit[] = [
    { id: uid(), name: "Read Quran — 1 page", frequency: "daily", createdAt: nowISO() },
    { id: uid(), name: "Exercise — 30 minutes", frequency: "daily", createdAt: nowISO() },
    { id: uid(), name: "Plan tomorrow before bed", frequency: "weekdays", createdAt: nowISO() },
  ];

  // Check-ins: give the demo life — recent streaks, nothing checked today
  // for the first habit (so it can be checked off), exercise done today.
  const checkIns: HabitCheckIn[] = [];
  const addCheckIns = (habitId: string, offsets: number[]) => {
    for (const off of offsets) {
      checkIns.push({ id: uid(), habitId, date: t(off), done: true });
    }
  };
  addCheckIns(habits[0].id, [-1, -2, -3, -4]);
  addCheckIns(habits[1].id, [0, -1, -2]);
  addCheckIns(habits[2].id, [-1, -3]);

  const focusSessions: FocusSession[] = [
    {
      id: uid(),
      taskId: tasks[6].id,
      startedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
      minutes: 25,
      completed: true,
      createdAt: nowISO(),
    },
    {
      id: uid(),
      taskId: null,
      startedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
      minutes: 50,
      completed: true,
      createdAt: nowISO(),
    },
  ];

  return {
    version: 1,
    tasks,
    projects,
    goals,
    habits,
    checkIns,
    focusSessions,
  };
}

/* -------------------------------------------------------- store plumbing
 *
 * State is bucketed per identity, driven by the session in lib/auth.ts:
 *  - demo session    → "velora-state-v1-demo", seeded with sample data
 *                      (the tutorial workspace — the ONLY place seed data
 *                      exists)
 *  - account session → "velora-state-v1-<accountId>", initialized EMPTY:
 *                      real accounts start with no tasks, projects, goals
 *                      or habits at all
 *  - no session      → in-memory empty state (the welcome gate is showing)
 *
 * When the session changes, the in-memory state is dropped and the new
 * identity's bucket is loaded, so accounts never see each other's data.
 */

const LEGACY_KEY = "velora-state-v1"; // pre-accounts single bucket
const DEMO_KEY = "velora-state-v1-demo";
const DEMO_SEED_IDS_KEY = "velora-demo-seed-ids";
const accountKey = (accountId: string) => `velora-state-v1-${accountId}`;

const EMPTY_STATE: VeloraState = {
  version: 1,
  tasks: [],
  projects: [],
  goals: [],
  habits: [],
  checkIns: [],
  focusSessions: [],
};

let state: VeloraState | null = null;
let activeKey: string | null = null;
const listeners = new Set<() => void>();

function storageKeyFor(session: Session | null): string | null {
  if (!session) return null;
  return session.kind === "demo" ? DEMO_KEY : accountKey(session.accountId);
}

/* Demo seed bookkeeping — the demo tour compares live state against the
 * ids that were in the sample data, so it can tell what the visitor
 * actually did themselves. */
export interface DemoSeedIds {
  taskIds: string[];
  incompleteTaskIds: string[];
  checkInIds: string[];
  focusSessionIds: string[];
}

function recordDemoSeedIds(from: VeloraState) {
  const ids: DemoSeedIds = {
    taskIds: from.tasks.map((t) => t.id),
    incompleteTaskIds: from.tasks.filter((t) => !t.completed).map((t) => t.id),
    checkInIds: from.checkIns.map((c) => c.id),
    focusSessionIds: from.focusSessions.map((s) => s.id),
  };
  try {
    window.localStorage.setItem(DEMO_SEED_IDS_KEY, JSON.stringify(ids));
  } catch {
    // non-fatal — the tour just becomes more lenient
  }
}

/** The ids of the original demo sample data (empty sets if unknown). */
export function getDemoSeedIds(): {
  taskIds: Set<string>;
  incompleteTaskIds: Set<string>;
  checkInIds: Set<string>;
  focusSessionIds: Set<string>;
} {
  try {
    const raw = window.localStorage.getItem(DEMO_SEED_IDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoSeedIds;
      return {
        taskIds: new Set(parsed.taskIds ?? []),
        incompleteTaskIds: new Set(parsed.incompleteTaskIds ?? []),
        checkInIds: new Set(parsed.checkInIds ?? []),
        focusSessionIds: new Set(parsed.focusSessionIds ?? []),
      };
    }
  } catch {
    // fall through to empty sets
  }
  return {
    taskIds: new Set(),
    incompleteTaskIds: new Set(),
    checkInIds: new Set(),
    focusSessionIds: new Set(),
  };
}

function readBucket(key: string): VeloraState | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as VeloraState;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.tasks)) {
        return parsed;
      }
    }
  } catch {
    // storage unavailable or corrupt
  }
  return null;
}

function loadState(): VeloraState {
  if (state) return state;
  const key = storageKeyFor(getSessionSnapshot());
  activeKey = key;

  if (!key) {
    // Signed out — welcome gate is up; serve a stable empty state.
    state = EMPTY_STATE;
    return state;
  }

  const existing = readBucket(key);
  if (existing) {
    state = existing;
    // Demo buckets created before seed-id tracking existed: adopt the
    // current contents as the tour baseline so steps aren't pre-checked.
    if (key === DEMO_KEY) {
      try {
        if (!window.localStorage.getItem(DEMO_SEED_IDS_KEY)) {
          recordDemoSeedIds(existing);
        }
      } catch {
        // non-fatal
      }
    }
    return state;
  }

  if (key === DEMO_KEY) {
    // First demo run. Migrate any pre-accounts local data into the demo
    // bucket if it exists; otherwise seed the tutorial sample data.
    const legacy = readBucket(LEGACY_KEY);
    state = legacy ?? seedState();
    recordDemoSeedIds(state);
    persist(state);
    return state;
  }

  // Real account, first run: completely EMPTY workspace. No seed data.
  state = EMPTY_STATE;
  persist(state);
  return state;
}

function persist(next: VeloraState) {
  if (!activeKey) return;
  try {
    window.localStorage.setItem(activeKey, JSON.stringify(next));
  } catch {
    // storage full/unavailable — state still lives in memory
  }
}

// When the session changes (sign in/out, enter/exit demo), drop the cached
// state so the next read loads the new identity's bucket.
subscribeSession(() => {
  state = null;
  activeKey = null;
  listeners.forEach((listener) => listener());
});

function setState(updater: (prev: VeloraState) => VeloraState) {
  const prev = loadState();
  const next = updater(prev);
  if (next === prev) return;
  state = next;
  persist(next);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): VeloraState {
  return loadState();
}

function getServerSnapshot(): VeloraState {
  return EMPTY_STATE;
}

/* ---------------------------------------------------------------- actions */

export interface NewTaskInput {
  title: string;
  priority?: Priority;
  dueDate?: string | null;
  projectId?: string | null;
  notes?: string;
  list?: string;
}

export const actions = {
  /* Tasks ------------------------------------------------------------ */
  addTask(input: NewTaskInput): Task {
    const task: Task = {
      id: uid(),
      title: input.title.trim(),
      notes: input.notes ?? "",
      priority: input.priority ?? "medium",
      dueDate: input.dueDate ?? null,
      completed: false,
      projectId: input.projectId ?? null,
      list: input.list ?? "inbox",
      createdAt: nowISO(),
    };
    setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
    return task;
  },

  updateTask(id: string, patch: Partial<Omit<Task, "id" | "createdAt">>) {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  },

  toggleTask(id: string) {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t,
      ),
    }));
  },

  deleteTask(id: string) {
    setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
  },

  /* Projects ---------------------------------------------------------- */
  addProject(input: { name: string; description?: string; color?: string }): Project {
    const project: Project = {
      id: uid(),
      name: input.name.trim(),
      description: input.description ?? "",
      color: input.color ?? PROJECT_COLORS[0],
      archived: false,
      createdAt: nowISO(),
    };
    setState((prev) => ({ ...prev, projects: [...prev.projects, project] }));
    return project;
  },

  updateProject(id: string, patch: Partial<Omit<Project, "id" | "createdAt">>) {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  },

  deleteProject(id: string) {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
      // orphaned tasks fall back to no project rather than being deleted
      tasks: prev.tasks.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)),
    }));
  },

  /* Goals -------------------------------------------------------------- */
  addGoal(input: { title: string; description?: string; targetDate?: string | null }): Goal {
    const goal: Goal = {
      id: uid(),
      title: input.title.trim(),
      description: input.description ?? "",
      targetDate: input.targetDate ?? null,
      milestones: [],
      createdAt: nowISO(),
    };
    setState((prev) => ({ ...prev, goals: [...prev.goals, goal] }));
    return goal;
  },

  deleteGoal(id: string) {
    setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
  },

  addMilestone(goalId: string, title: string) {
    const milestone: Milestone = { id: uid(), title: title.trim(), done: false };
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, milestones: [...g.milestones, milestone] } : g,
      ),
    }));
  },

  toggleMilestone(goalId: string, milestoneId: string) {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              milestones: g.milestones.map((m) =>
                m.id === milestoneId ? { ...m, done: !m.done } : m,
              ),
            }
          : g,
      ),
    }));
  },

  /* Habits -------------------------------------------------------------- */
  addHabit(input: { name: string; frequency?: HabitFrequency }): Habit {
    const habit: Habit = {
      id: uid(),
      name: input.name.trim(),
      frequency: input.frequency ?? "daily",
      createdAt: nowISO(),
    };
    setState((prev) => ({ ...prev, habits: [...prev.habits, habit] }));
    return habit;
  },

  deleteHabit(id: string) {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
      checkIns: prev.checkIns.filter((c) => c.habitId !== id),
    }));
  },

  /** Flip the done state of a habit on a given date (default today). */
  toggleCheckIn(habitId: string, date: string = todayKey()) {
    setState((prev) => {
      const existing = prev.checkIns.find((c) => c.habitId === habitId && c.date === date);
      if (existing) {
        return {
          ...prev,
          checkIns: prev.checkIns.map((c) =>
            c.id === existing.id ? { ...c, done: !c.done } : c,
          ),
        };
      }
      return {
        ...prev,
        checkIns: [...prev.checkIns, { id: uid(), habitId, date, done: true }],
      };
    });
  },

  /* Focus sessions ------------------------------------------------------ */
  addFocusSession(input: {
    taskId?: string | null;
    minutes: number;
    completed?: boolean;
    startedAt?: string;
  }): FocusSession {
    const session: FocusSession = {
      id: uid(),
      taskId: input.taskId ?? null,
      startedAt: input.startedAt ?? nowISO(),
      minutes: input.minutes,
      completed: input.completed ?? true,
      createdAt: nowISO(),
    };
    setState((prev) => ({ ...prev, focusSessions: [session, ...prev.focusSessions] }));
    return session;
  },

  /**
   * Wipe the current identity's data. Demo reseeds the tutorial sample
   * data; real accounts go back to a completely empty workspace.
   */
  resetAll() {
    const session = getSessionSnapshot();
    if (session?.kind === "demo") {
      const fresh = seedState();
      recordDemoSeedIds(fresh);
      setState(() => fresh);
    } else {
      setState(() => EMPTY_STATE);
    }
  },
};

export type VeloraActions = typeof actions;

/* ------------------------------------------------------------------ hook */

/**
 * Read the whole store + actions. Re-renders the component on any change.
 * During SSR / first paint the state is empty; real data appears on mount.
 */
export function useVelora(): { state: VeloraState; actions: VeloraActions } {
  const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { state: current, actions };
}

/* ------------------------------------------------------- computed helpers */

export interface Progress {
  done: number;
  total: number;
  /** 0–100, rounded */
  percent: number;
}

/** Progress of a project = completed tasks ÷ total tasks in it. */
export function projectProgress(state: VeloraState, projectId: string): Progress {
  const inProject = state.tasks.filter((t) => t.projectId === projectId);
  const done = inProject.filter((t) => t.completed).length;
  const total = inProject.length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

/** Progress of a goal = done milestones ÷ total milestones. */
export function goalProgress(goal: Goal): Progress {
  const total = goal.milestones.length;
  const done = goal.milestones.filter((m) => m.done).length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

/** Is a habit checked off on a given date? */
export function isHabitDoneOn(state: VeloraState, habitId: string, date: string): boolean {
  return state.checkIns.some((c) => c.habitId === habitId && c.date === date && c.done);
}

/**
 * Current streak for a habit: consecutive done days ending today — or
 * ending yesterday if today isn't checked yet (the streak is still alive
 * until the day ends).
 */
export function habitStreak(state: VeloraState, habitId: string): number {
  const doneDates = new Set(
    state.checkIns.filter((c) => c.habitId === habitId && c.done).map((c) => c.date),
  );
  let streak = 0;
  let cursor = new Date();
  if (!doneDates.has(dateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1); // today not done yet — start from yesterday
  }
  while (doneDates.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export function byPriorityThenDate(a: Task, b: Task): number {
  const byPriority = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
  if (byPriority !== 0) return byPriority;
  const ad = a.dueDate ?? "9999-12-31";
  const bd = b.dueDate ?? "9999-12-31";
  if (ad !== bd) return ad < bd ? -1 : 1;
  return a.createdAt < b.createdAt ? -1 : 1;
}

/**
 * Tasks that need attention today: not completed, due today or overdue,
 * sorted by due date (most overdue first) then priority.
 */
export function getTodayTasks(state: VeloraState): Task[] {
  const today = todayKey();
  return state.tasks
    .filter((t) => !t.completed && t.dueDate !== null && t.dueDate <= today)
    .sort((a, b) => {
      if (a.dueDate !== b.dueDate) return (a.dueDate ?? "") < (b.dueDate ?? "") ? -1 : 1;
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    });
}

/** Active (non-archived) projects, oldest first. */
export function getActiveProjects(state: VeloraState): Project[] {
  return state.projects.filter((p) => !p.archived);
}

/** Human label for a due date relative to today: "Today", "Tomorrow", "Overdue · …", etc. */
export function dueLabel(task: Task): { text: string; tone: "overdue" | "today" | "soon" | "future" | "none" } {
  if (!task.dueDate) return { text: "No date", tone: "none" };
  const today = todayKey();
  const pretty = parseKey(task.dueDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  if (task.dueDate < today) return { text: `Overdue · ${pretty}`, tone: "overdue" };
  if (task.dueDate === today) return { text: "Today", tone: "today" };
  if (task.dueDate === todayKey(1)) return { text: "Tomorrow", tone: "soon" };
  return { text: pretty, tone: "future" };
}
