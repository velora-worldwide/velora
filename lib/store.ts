"use client";

/**
 * VELORA — data layer.
 *
 * One typed store behind the `useVelora()` hook (React
 * useSyncExternalStore: one shared state object, replaced — never
 * mutated — on every change), with two backends chosen by session:
 *
 *  - Demo session → localStorage bucket seeded with sample data (the
 *    tutorial workspace — the ONLY place seed data exists). Unchanged
 *    from the local build; no Supabase involved.
 *  - Account session (Regular / Organization) → Supabase. State loads
 *    from the database tables on sign-in, and every action writes
 *    through to Supabase (insert/update/delete) while updating the
 *    local cache immediately, so the UI stays instant and the exported
 *    actions API is exactly what the pages already use. Real accounts
 *    start EMPTY — a fresh account simply has no rows yet.
 *  - No session → in-memory empty state (the welcome gate is showing).
 *
 * Row Level Security ("own rows" policies) means the database itself
 * guarantees users only ever read/write their own rows.
 *
 * Note: the app-level Task type has a `list` field that the current
 * database schema has no column for; for Supabase accounts it is not
 * persisted and reads back as "inbox".
 */

import { useSyncExternalStore } from "react";
import {
  getSessionSnapshot,
  subscribeSession,
  type Session,
} from "./auth";
import { supabase } from "./supabase";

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

export interface Note {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: string;
  /** ISO datetime, bumped on every edit */
  updatedAt: string;
}

export interface VeloraState {
  version: number;
  tasks: Task[];
  projects: Project[];
  goals: Goal[];
  habits: Habit[];
  checkIns: HabitCheckIn[];
  focusSessions: FocusSession[];
  notes: Note[];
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

  const notes: Note[] = [
    {
      id: uid(),
      title: "Welcome to VELORA Notes",
      body: [
        "Notes is your place to think in writing — quick thoughts, lists, drafts, anything you want to keep.",
        "",
        "A few things to try:",
        "· Click “New note” and start typing — everything saves as you write.",
        "· Pin the notes you reach for most; pinned notes stay at the top.",
        "· Use the search box to find a note by any word in its title or text.",
        "",
        "This sample note only exists in the Demo. Real accounts start with an empty Notes page — your words only.",
      ].join("\n"),
      pinned: true,
      createdAt: nowISO(),
      updatedAt: nowISO(),
    },
    {
      id: uid(),
      title: "Ideas for the week",
      body: [
        "· Plan the VELORA launch checklist",
        "· One small improvement to the business website",
        "· Call a friend I haven't spoken to in a while",
      ].join("\n"),
      pinned: false,
      createdAt: nowISO(),
      updatedAt: nowISO(),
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
    notes,
  };
}

/* -------------------------------------------------------- store plumbing
 *
 * Demo sessions use a localStorage bucket ("velora-state-v1-demo"),
 * seeded once with the tutorial sample data. Account sessions load from
 * Supabase and write through to it; nothing account-related is persisted
 * locally. When the session changes, the in-memory state is dropped so
 * identities never see each other's data.
 */

const LEGACY_KEY = "velora-state-v1"; // pre-accounts single bucket
const DEMO_KEY = "velora-state-v1-demo";
const DEMO_SEED_IDS_KEY = "velora-demo-seed-ids";

const EMPTY_STATE: VeloraState = {
  version: 1,
  tasks: [],
  projects: [],
  goals: [],
  habits: [],
  checkIns: [],
  focusSessions: [],
  notes: [],
};

let state: VeloraState | null = null;
/** The demo localStorage key while a demo session is active, else null. */
let activeKey: string | null = null;
/** Account id whose Supabase data `state` currently holds, if any. */
let accountLoadedFor: string | null = null;
/** Account id with a Supabase load in flight, if any. */
let accountLoadingFor: string | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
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
        // Buckets saved before the Notes module landed have no notes array.
        if (!Array.isArray(parsed.notes)) parsed.notes = [];
        return parsed;
      }
    }
  } catch {
    // storage unavailable or corrupt
  }
  return null;
}

function loadDemoState(): VeloraState {
  activeKey = DEMO_KEY;
  const existing = readBucket(DEMO_KEY);
  if (existing) {
    // Demo buckets created before seed-id tracking existed: adopt the
    // current contents as the tour baseline so steps aren't pre-checked.
    try {
      if (!window.localStorage.getItem(DEMO_SEED_IDS_KEY)) {
        recordDemoSeedIds(existing);
      }
    } catch {
      // non-fatal
    }
    return existing;
  }
  // First demo run. Migrate any pre-accounts local data into the demo
  // bucket if it exists; otherwise seed the tutorial sample data.
  const legacy = readBucket(LEGACY_KEY);
  const fresh = legacy ?? seedState();
  recordDemoSeedIds(fresh);
  try {
    window.localStorage.setItem(DEMO_KEY, JSON.stringify(fresh));
  } catch {
    // storage unavailable — state still lives in memory
  }
  return fresh;
}

function loadState(): VeloraState {
  if (state) return state;
  const session = getSessionSnapshot();

  if (!session) {
    // Signed out — welcome gate is up; serve a stable empty state.
    state = EMPTY_STATE;
    return state;
  }

  if (session.kind === "demo") {
    state = loadDemoState();
    return state;
  }

  // Account session: data comes from Supabase. Until the load lands we
  // serve the empty state (the shell shows a loading indicator via
  // useDataReady); the completed load swaps the real state in.
  activeKey = null;
  if (accountLoadedFor === session.accountId && state) return state;
  ensureRemoteLoad(session.accountId);
  state = EMPTY_STATE;
  return state;
}

function persist(next: VeloraState) {
  if (!activeKey) return; // account sessions persist to Supabase, not here
  try {
    window.localStorage.setItem(activeKey, JSON.stringify(next));
  } catch {
    // storage full/unavailable — state still lives in memory
  }
}

// When the session identity changes (sign in/out, enter/exit demo), drop
// the cached state so the next read loads the new identity's data. Auth
// also emits for token refreshes / profile loads — those keep the same
// identity key and must NOT trigger a reload.
let lastSessionKey: string | undefined;

subscribeSession(() => {
  const s = getSessionSnapshot();
  const key =
    s === null ? "none" : s.kind === "demo" ? "demo" : `account:${s.accountId}`;
  if (key === lastSessionKey) return;
  lastSessionKey = key;
  state = null;
  activeKey = null;
  accountLoadedFor = null;
  accountLoadingFor = null;
  notify();
});

function setState(updater: (prev: VeloraState) => VeloraState) {
  const prev = loadState();
  const next = updater(prev);
  if (next === prev) return;
  state = next;
  persist(next);
  notify();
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

/* ------------------------------------------------------ supabase mapping */

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  color: string;
  archived: boolean;
  created_at: string;
}

interface TaskRow {
  id: string;
  project_id: string | null;
  title: string;
  notes: string | null;
  priority: Priority;
  due_date: string | null;
  completed: boolean;
  created_at: string;
}

interface GoalRow {
  id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  created_at: string;
}

interface MilestoneRow {
  id: string;
  goal_id: string;
  title: string;
  done: boolean;
  created_at: string;
}

interface HabitRow {
  id: string;
  name: string;
  frequency: HabitFrequency;
  created_at: string;
}

interface CheckInRow {
  id: string;
  habit_id: string;
  date: string;
  done: boolean;
}

interface FocusRow {
  id: string;
  task_id: string | null;
  minutes: number;
  completed: boolean;
  started_at: string;
  created_at: string;
}

interface NoteRow {
  id: string;
  title: string | null;
  body: string | null;
  pinned: boolean;
  created_at: string;
  updated_at: string;
}

async function loadRemoteState(userId: string): Promise<VeloraState> {
  const [projectsRes, tasksRes, goalsRes, milestonesRes, habitsRes, checkInsRes, focusRes, notesRes] =
    await Promise.all([
      supabase.from("projects").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
      supabase.from("tasks").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase.from("goals").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
      supabase.from("milestones").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
      supabase.from("habits").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
      supabase.from("check_ins").select("*").eq("user_id", userId).order("date", { ascending: true }),
      supabase.from("focus_sessions").select("*").eq("user_id", userId).order("started_at", { ascending: false }),
      supabase.from("notes").select("*").eq("user_id", userId).order("updated_at", { ascending: false }),
    ]);

  const results = { projectsRes, tasksRes, goalsRes, milestonesRes, habitsRes, checkInsRes, focusRes, notesRes };
  for (const [label, res] of Object.entries(results)) {
    if (res.error) console.error(`[velora] failed to load ${label}:`, res.error.message);
  }

  const milestonesByGoal = new Map<string, Milestone[]>();
  for (const m of (milestonesRes.data ?? []) as MilestoneRow[]) {
    const list = milestonesByGoal.get(m.goal_id) ?? [];
    list.push({ id: m.id, title: m.title, done: m.done });
    milestonesByGoal.set(m.goal_id, list);
  }

  return {
    version: 1,
    projects: ((projectsRes.data ?? []) as ProjectRow[]).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description ?? "",
      color: p.color,
      archived: p.archived,
      createdAt: p.created_at,
    })),
    tasks: ((tasksRes.data ?? []) as TaskRow[]).map((t) => ({
      id: t.id,
      title: t.title,
      notes: t.notes ?? "",
      priority: t.priority,
      dueDate: t.due_date,
      completed: t.completed,
      projectId: t.project_id,
      list: "inbox", // no `list` column in the current schema
      createdAt: t.created_at,
    })),
    goals: ((goalsRes.data ?? []) as GoalRow[]).map((g) => ({
      id: g.id,
      title: g.title,
      description: g.description ?? "",
      targetDate: g.target_date,
      milestones: milestonesByGoal.get(g.id) ?? [],
      createdAt: g.created_at,
    })),
    habits: ((habitsRes.data ?? []) as HabitRow[]).map((h) => ({
      id: h.id,
      name: h.name,
      frequency: h.frequency,
      createdAt: h.created_at,
    })),
    checkIns: ((checkInsRes.data ?? []) as CheckInRow[]).map((c) => ({
      id: c.id,
      habitId: c.habit_id,
      date: c.date,
      done: c.done,
    })),
    focusSessions: ((focusRes.data ?? []) as FocusRow[]).map((s) => ({
      id: s.id,
      taskId: s.task_id,
      startedAt: s.started_at,
      minutes: s.minutes,
      completed: s.completed,
      createdAt: s.created_at,
    })),
    notes: ((notesRes.data ?? []) as NoteRow[]).map((n) => ({
      id: n.id,
      title: n.title ?? "",
      body: n.body ?? "",
      pinned: n.pinned,
      createdAt: n.created_at,
      updatedAt: n.updated_at,
    })),
  };
}

function ensureRemoteLoad(userId: string) {
  if (accountLoadedFor === userId || accountLoadingFor === userId) return;
  accountLoadingFor = userId;
  void loadRemoteState(userId)
    .then((remote) => {
      if (accountLoadingFor !== userId) return; // session changed mid-load
      accountLoadingFor = null;
      accountLoadedFor = userId;
      // Only swap in if the current session is still this account.
      const session = getSessionSnapshot();
      if (session?.kind === "account" && session.accountId === userId) {
        state = remote;
        notify();
      }
    })
    .catch((err) => {
      if (accountLoadingFor === userId) accountLoadingFor = null;
      console.error("[velora] failed to load account data:", err);
    });
}

/** The signed-in account id when the current session is an account. */
function currentAccountId(): string | null {
  const session: Session | null = getSessionSnapshot();
  return session?.kind === "account" ? session.accountId : null;
}

/**
 * Fire-and-forget Supabase write-through. The local cache is already
 * updated; a failed write is logged, never thrown into the UI.
 */
function syncWrite(
  label: string,
  run: () => PromiseLike<{ error: { message: string } | null }>,
) {
  if (!currentAccountId()) return;
  void (async () => {
    try {
      const { error } = await run();
      if (error) console.error(`[velora] sync ${label} failed:`, error.message);
    } catch (err) {
      console.error(`[velora] sync ${label} failed:`, err);
    }
  })();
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
    const userId = currentAccountId();
    if (userId) {
      syncWrite("addTask", () =>
        supabase.from("tasks").insert({
          id: task.id,
          user_id: userId,
          project_id: task.projectId,
          title: task.title,
          notes: task.notes,
          priority: task.priority,
          due_date: task.dueDate,
          completed: task.completed,
          created_at: task.createdAt,
        }),
      );
    }
    return task;
  },

  updateTask(id: string, patch: Partial<Omit<Task, "id" | "createdAt">>) {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
    const row: Record<string, unknown> = {};
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.notes !== undefined) row.notes = patch.notes;
    if (patch.priority !== undefined) row.priority = patch.priority;
    if (patch.dueDate !== undefined) row.due_date = patch.dueDate;
    if (patch.completed !== undefined) row.completed = patch.completed;
    if (patch.projectId !== undefined) row.project_id = patch.projectId;
    if (Object.keys(row).length > 0) {
      syncWrite("updateTask", () => supabase.from("tasks").update(row).eq("id", id));
    }
  },

  toggleTask(id: string) {
    const current = loadState().tasks.find((t) => t.id === id);
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t,
      ),
    }));
    if (current) {
      syncWrite("toggleTask", () =>
        supabase.from("tasks").update({ completed: !current.completed }).eq("id", id),
      );
    }
  },

  deleteTask(id: string) {
    setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
    syncWrite("deleteTask", () => supabase.from("tasks").delete().eq("id", id));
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
    const userId = currentAccountId();
    if (userId) {
      syncWrite("addProject", () =>
        supabase.from("projects").insert({
          id: project.id,
          user_id: userId,
          name: project.name,
          description: project.description,
          color: project.color,
          archived: project.archived,
          created_at: project.createdAt,
        }),
      );
    }
    return project;
  },

  updateProject(id: string, patch: Partial<Omit<Project, "id" | "createdAt">>) {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
    const row: Record<string, unknown> = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.description !== undefined) row.description = patch.description;
    if (patch.color !== undefined) row.color = patch.color;
    if (patch.archived !== undefined) row.archived = patch.archived;
    if (Object.keys(row).length > 0) {
      syncWrite("updateProject", () => supabase.from("projects").update(row).eq("id", id));
    }
  },

  deleteProject(id: string) {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
      // orphaned tasks fall back to no project rather than being deleted
      tasks: prev.tasks.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)),
    }));
    // The database does the same via ON DELETE SET NULL on tasks.project_id.
    syncWrite("deleteProject", () => supabase.from("projects").delete().eq("id", id));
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
    const userId = currentAccountId();
    if (userId) {
      syncWrite("addGoal", () =>
        supabase.from("goals").insert({
          id: goal.id,
          user_id: userId,
          title: goal.title,
          description: goal.description,
          target_date: goal.targetDate,
          created_at: goal.createdAt,
        }),
      );
    }
    return goal;
  },

  deleteGoal(id: string) {
    setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
    // Milestones are removed by ON DELETE CASCADE.
    syncWrite("deleteGoal", () => supabase.from("goals").delete().eq("id", id));
  },

  addMilestone(goalId: string, title: string) {
    const milestone: Milestone = { id: uid(), title: title.trim(), done: false };
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, milestones: [...g.milestones, milestone] } : g,
      ),
    }));
    const userId = currentAccountId();
    if (userId) {
      syncWrite("addMilestone", () =>
        supabase.from("milestones").insert({
          id: milestone.id,
          user_id: userId,
          goal_id: goalId,
          title: milestone.title,
          done: milestone.done,
        }),
      );
    }
  },

  deleteMilestone(goalId: string, milestoneId: string) {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? { ...g, milestones: g.milestones.filter((m) => m.id !== milestoneId) }
          : g,
      ),
    }));
    syncWrite("deleteMilestone", () =>
      supabase.from("milestones").delete().eq("id", milestoneId),
    );
  },

  toggleMilestone(goalId: string, milestoneId: string) {
    const goal = loadState().goals.find((g) => g.id === goalId);
    const milestone = goal?.milestones.find((m) => m.id === milestoneId);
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
    if (milestone) {
      syncWrite("toggleMilestone", () =>
        supabase.from("milestones").update({ done: !milestone.done }).eq("id", milestoneId),
      );
    }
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
    const userId = currentAccountId();
    if (userId) {
      syncWrite("addHabit", () =>
        supabase.from("habits").insert({
          id: habit.id,
          user_id: userId,
          name: habit.name,
          frequency: habit.frequency,
          created_at: habit.createdAt,
        }),
      );
    }
    return habit;
  },

  deleteHabit(id: string) {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
      checkIns: prev.checkIns.filter((c) => c.habitId !== id),
    }));
    // Check-ins are removed by ON DELETE CASCADE.
    syncWrite("deleteHabit", () => supabase.from("habits").delete().eq("id", id));
  },

  /** Flip the done state of a habit on a given date (default today). */
  toggleCheckIn(habitId: string, date: string = todayKey()) {
    const existing = loadState().checkIns.find(
      (c) => c.habitId === habitId && c.date === date,
    );
    if (existing) {
      setState((prev) => ({
        ...prev,
        checkIns: prev.checkIns.map((c) =>
          c.id === existing.id ? { ...c, done: !c.done } : c,
        ),
      }));
      syncWrite("toggleCheckIn", () =>
        supabase.from("check_ins").update({ done: !existing.done }).eq("id", existing.id),
      );
      return;
    }
    const checkIn: HabitCheckIn = { id: uid(), habitId, date, done: true };
    setState((prev) => ({ ...prev, checkIns: [...prev.checkIns, checkIn] }));
    const userId = currentAccountId();
    if (userId) {
      syncWrite("toggleCheckIn", () =>
        supabase.from("check_ins").insert({
          id: checkIn.id,
          user_id: userId,
          habit_id: habitId,
          date,
          done: true,
        }),
      );
    }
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
    const userId = currentAccountId();
    if (userId) {
      syncWrite("addFocusSession", () =>
        supabase.from("focus_sessions").insert({
          id: session.id,
          user_id: userId,
          task_id: session.taskId,
          minutes: session.minutes,
          completed: session.completed,
          started_at: session.startedAt,
          created_at: session.createdAt,
        }),
      );
    }
    return session;
  },

  /* Notes --------------------------------------------------------------- */
  addNote(input?: { title?: string; body?: string }): Note {
    const stamp = nowISO();
    const note: Note = {
      id: uid(),
      title: (input?.title ?? "").trim(),
      body: input?.body ?? "",
      pinned: false,
      createdAt: stamp,
      updatedAt: stamp,
    };
    setState((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
    const userId = currentAccountId();
    if (userId) {
      syncWrite("addNote", () =>
        supabase.from("notes").insert({
          id: note.id,
          user_id: userId,
          title: note.title,
          body: note.body,
          pinned: note.pinned,
          created_at: note.createdAt,
          updated_at: note.updatedAt,
        }),
      );
    }
    return note;
  },

  /** Edit a note; every edit bumps updatedAt (and so its sort position). */
  updateNote(id: string, patch: { title?: string; body?: string; pinned?: boolean }) {
    const updatedAt = nowISO();
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt } : n)),
    }));
    const row: Record<string, unknown> = { updated_at: updatedAt };
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.body !== undefined) row.body = patch.body;
    if (patch.pinned !== undefined) row.pinned = patch.pinned;
    syncWrite("updateNote", () => supabase.from("notes").update(row).eq("id", id));
  },

  deleteNote(id: string) {
    setState((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
    syncWrite("deleteNote", () => supabase.from("notes").delete().eq("id", id));
  },

  togglePinNote(id: string) {
    const current = loadState().notes.find((n) => n.id === id);
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));
    if (current) {
      syncWrite("togglePinNote", () =>
        supabase.from("notes").update({ pinned: !current.pinned }).eq("id", id),
      );
    }
  },

  /**
   * Wipe the current identity's data. Demo reseeds the tutorial sample
   * data; real accounts delete all their rows and go back to a
   * completely empty workspace.
   */
  resetAll() {
    const session = getSessionSnapshot();
    if (session?.kind === "demo") {
      const fresh = seedState();
      recordDemoSeedIds(fresh);
      setState(() => fresh);
      return;
    }
    setState(() => EMPTY_STATE);
    const userId = currentAccountId();
    if (userId) {
      // Children first where foreign keys need it; the rest cascade.
      const tables = [
        "check_ins",
        "milestones",
        "focus_sessions",
        "notes",
        "tasks",
        "goals",
        "habits",
        "projects",
      ] as const;
      void (async () => {
        for (const table of tables) {
          const { error } = await supabase
            .from(table)
            .delete()
            .eq("user_id", userId);
          if (error) {
            console.error(`[velora] resetAll: failed to clear ${table}:`, error.message);
          }
        }
      })();
    }
  },
};

export type VeloraActions = typeof actions;

/* ------------------------------------------------------------------ hooks */

/**
 * Read the whole store + actions. Re-renders the component on any change.
 * During SSR / first paint the state is empty; real data appears on mount
 * (for accounts, once the Supabase load lands).
 */
export function useVelora(): { state: VeloraState; actions: VeloraActions } {
  const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { state: current, actions };
}

function getDataReadySnapshot(): boolean {
  const session = getSessionSnapshot();
  if (!session || session.kind === "demo") return true;
  return accountLoadedFor === session.accountId;
}

/**
 * Is the current identity's data ready to show? Demo and signed-out are
 * always ready; an account is ready once its Supabase rows have loaded.
 * The app shell uses this to show a subtle loading state meanwhile.
 */
export function useDataReady(): boolean {
  return useSyncExternalStore(subscribe, getDataReadySnapshot, () => true);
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
