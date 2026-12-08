"use strict";
/* ===========================================================================
   VELORA — plain HTML/CSS/JS edition (no frameworks, no build step).
   A faithful port of the Next.js app in ../ — same design, same data
   model, same Supabase project, same behaviors:

     · Welcome gate: Demo / Regular / Organization + sign-in + GitHub
     · Demo mode: localStorage sample data, never touches Supabase
     · Accounts: Supabase Auth; data loads from / writes through to the
       same tables the Next app uses (projects, tasks, goals, milestones,
       habits, check_ins, focus_sessions, notes)
     · Modules: Dashboard, Tasks, Notes, Projects, Calendar, Goals,
       Habits, Focus Mode, Team, Settings (incl. Supabase MFA 2-Step)

   Structure of this file:
     1. Config + Supabase client        5. Router + render orchestration
     2. Date / id / text utilities      6. Welcome gate
     3. Data store (demo + accounts)    7. Module views
     4. Auth (Supabase)                 8. Event wiring + boot
   =========================================================================== */

/* ------------------------------------------------------- 1. config ------ */

var SUPABASE_URL = "https://fyllobctzyxmsfyjlubw.supabase.co";
var SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ5bGxvYmN0enl4bXNmeWpsdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2ODQ0MTAsImV4cCI6MjExMjI2MDQxMH0.JBfwNzIcroNnYmL765hZnmRJyaqzEaVLIaPpyqqk2RM";

/* PKCE flow: OAuth / email-confirmation returns carry ?code= in the query
   string instead of tokens in the hash, so they never collide with the
   hash-based view routing below. */
var supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { flowType: "pkce" },
});

/** This page's URL without any hash — where OAuth sends the user back. */
function appUrl() {
  return window.location.href.split("#")[0];
}

/* -------------------------------------------------- 2. utilities -------- */

/** Format a Date as a local yyyy-mm-dd key (no UTC shifting). */
function dateKey(d) {
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

/** yyyy-mm-dd for today, offset by `offset` days (negative = past). */
function todayKey(offset) {
  var d = new Date();
  d.setDate(d.getDate() + (offset || 0));
  return dateKey(d);
}

function parseKey(key) {
  var parts = key.split("-").map(Number);
  return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
}

function uid() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

function nowISO() {
  return new Date().toISOString();
}

/** Escape a string for safe insertion into HTML. */
function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Score a password by length + variety (client-side hint only). 0–3. */
function passwordStrength(password) {
  if (!password) return { score: 0, label: "" };
  var points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  var variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(function (re) {
    return re.test(password);
  }).length;
  if (variety >= 2) points += 1;
  if (variety >= 3) points += 1;
  if (password.length >= 8 && variety >= 2 && points >= 3) return { score: 3, label: "Strong" };
  if (points >= 2) return { score: 2, label: "Fair" };
  return { score: 1, label: "Weak" };
}
var STRENGTH_COLORS = ["", "#c07a7a", "#c9a86a", "#7fae8d"];

/* ------------------------------------------- 3. data store -------------- */
/*
 * One state object, replaced — never mutated — on every change, with two
 * backends chosen by session (exactly like lib/store.ts):
 *  - Demo    → localStorage bucket "velora-state-v1-demo", seeded once
 *              with the tutorial sample data. No Supabase involved.
 *  - Account → loaded from Supabase on sign-in; every action updates the
 *              local cache immediately and writes through to Supabase.
 *              Real accounts start EMPTY (no rows yet).
 *  - None    → empty state behind the Welcome gate.
 */

var PROJECT_COLORS = ["#c0c0c8", "#7fae8d", "#c9a86a", "#8ea6c1", "#b08ea6"];

function emptyState() {
  return {
    version: 1,
    tasks: [],
    projects: [],
    goals: [],
    habits: [],
    checkIns: [],
    focusSessions: [],
    notes: [],
  };
}

function seedState() {
  var t = todayKey;
  var projects = [
    { id: uid(), name: "VELORA — Productivity Hub", description: "Build Phase 1 of the VELORA super platform.", color: PROJECT_COLORS[0], archived: false, createdAt: nowISO() },
    { id: uid(), name: "Al-Islam MD Website", description: "Client and business website work.", color: PROJECT_COLORS[3], archived: false, createdAt: nowISO() },
    { id: uid(), name: "Home & Family", description: "Everyday life admin.", color: PROJECT_COLORS[1], archived: false, createdAt: nowISO() },
  ];
  var velora = projects[0], website = projects[1], home = projects[2];

  var tasks = [
    { id: uid(), title: "Review the VELORA roadmap", notes: "", priority: "high", dueDate: t(0), completed: false, projectId: velora.id, list: "work", createdAt: nowISO() },
    { id: uid(), title: "Sketch the Tasks page layout", notes: "", priority: "medium", dueDate: t(0), completed: false, projectId: velora.id, list: "work", createdAt: nowISO() },
    { id: uid(), title: "Reply to client emails", notes: "", priority: "medium", dueDate: t(-1), completed: false, projectId: website.id, list: "work", createdAt: nowISO() },
    { id: uid(), title: "Update portfolio screenshots", notes: "", priority: "low", dueDate: t(2), completed: false, projectId: website.id, list: "work", createdAt: nowISO() },
    { id: uid(), title: "Book dentist appointment", notes: "", priority: "low", dueDate: t(1), completed: false, projectId: home.id, list: "personal", createdAt: nowISO() },
    { id: uid(), title: "Read 20 pages of current book", notes: "", priority: "medium", dueDate: null, completed: false, projectId: null, list: "personal", createdAt: nowISO() },
    { id: uid(), title: "Set up the VELORA GitHub repo", notes: "", priority: "high", dueDate: t(-2), completed: true, projectId: velora.id, list: "work", createdAt: nowISO() },
  ];

  var goals = [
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

  var habits = [
    { id: uid(), name: "Read Quran — 1 page", frequency: "daily", createdAt: nowISO() },
    { id: uid(), name: "Exercise — 30 minutes", frequency: "daily", createdAt: nowISO() },
    { id: uid(), name: "Plan tomorrow before bed", frequency: "weekdays", createdAt: nowISO() },
  ];

  var checkIns = [];
  function addCheckIns(habitId, offsets) {
    offsets.forEach(function (off) {
      checkIns.push({ id: uid(), habitId: habitId, date: t(off), done: true });
    });
  }
  addCheckIns(habits[0].id, [-1, -2, -3, -4]);
  addCheckIns(habits[1].id, [0, -1, -2]);
  addCheckIns(habits[2].id, [-1, -3]);

  var focusSessions = [
    { id: uid(), taskId: tasks[6].id, startedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(), minutes: 25, completed: true, createdAt: nowISO() },
    { id: uid(), taskId: null, startedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(), minutes: 50, completed: true, createdAt: nowISO() },
  ];

  var notes = [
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

  return { version: 1, tasks: tasks, projects: projects, goals: goals, habits: habits, checkIns: checkIns, focusSessions: focusSessions, notes: notes };
}

/* Demo seed bookkeeping — the demo tour compares live state against the
   ids that were in the sample data, to tell what the visitor did. */
var LEGACY_KEY = "velora-state-v1";
var DEMO_KEY = "velora-state-v1-demo";
var DEMO_SEED_IDS_KEY = "velora-demo-seed-ids";

function recordDemoSeedIds(from) {
  var ids = {
    taskIds: from.tasks.map(function (x) { return x.id; }),
    incompleteTaskIds: from.tasks.filter(function (x) { return !x.completed; }).map(function (x) { return x.id; }),
    checkInIds: from.checkIns.map(function (x) { return x.id; }),
    focusSessionIds: from.focusSessions.map(function (x) { return x.id; }),
  };
  try { localStorage.setItem(DEMO_SEED_IDS_KEY, JSON.stringify(ids)); } catch (e) { /* non-fatal */ }
}

function getDemoSeedIds() {
  var empty = { taskIds: new Set(), incompleteTaskIds: new Set(), checkInIds: new Set(), focusSessionIds: new Set() };
  try {
    var raw = localStorage.getItem(DEMO_SEED_IDS_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      return {
        taskIds: new Set(parsed.taskIds || []),
        incompleteTaskIds: new Set(parsed.incompleteTaskIds || []),
        checkInIds: new Set(parsed.checkInIds || []),
        focusSessionIds: new Set(parsed.focusSessionIds || []),
      };
    }
  } catch (e) { /* fall through */ }
  return empty;
}

function readBucket(key) {
  try {
    var raw = localStorage.getItem(key);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1 && Array.isArray(parsed.tasks)) {
        if (!Array.isArray(parsed.notes)) parsed.notes = [];
        return parsed;
      }
    }
  } catch (e) { /* storage unavailable or corrupt */ }
  return null;
}

function loadDemoState() {
  var existing = readBucket(DEMO_KEY);
  if (existing) {
    try {
      if (!localStorage.getItem(DEMO_SEED_IDS_KEY)) recordDemoSeedIds(existing);
    } catch (e) { /* non-fatal */ }
    return existing;
  }
  var legacy = readBucket(LEGACY_KEY);
  var fresh = legacy || seedState();
  recordDemoSeedIds(fresh);
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(fresh)); } catch (e) { /* in-memory only */ }
  return fresh;
}

/* ---- store core ---- */

var store = {
  state: null,          // current VeloraState (never mutated in place)
  mode: "none",         // "demo" | "account" | "none"
  accountId: null,      // account whose data `state` holds
  loadedFor: null,      // account id whose Supabase load has landed
  loadingFor: null,     // account id with a load in flight
};

function currentSession() {
  // Defined in the auth section; hoisted function declaration.
  return getSession();
}

function currentAccountId() {
  var s = currentSession();
  return s && s.kind === "account" ? s.accountId : null;
}

function ensureState() {
  if (store.state) return store.state;
  var s = currentSession();
  if (!s) {
    store.mode = "none";
    store.state = emptyState();
    return store.state;
  }
  if (s.kind === "demo") {
    store.mode = "demo";
    store.state = loadDemoState();
    return store.state;
  }
  store.mode = "account";
  store.accountId = s.accountId;
  if (store.loadedFor === s.accountId && store.state) return store.state;
  ensureRemoteLoad(s.accountId);
  store.state = emptyState();
  return store.state;
}

function dataReady() {
  var s = currentSession();
  if (!s || s.kind === "demo") return true;
  return store.loadedFor === s.accountId;
}

function setState(next) {
  store.state = next;
  if (store.mode === "demo") {
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(next)); } catch (e) { /* full/unavailable */ }
  }
  renderView();
}

/** Called when the session identity changes: drop cached data. */
function resetStoreForSession() {
  store.state = null;
  store.mode = "none";
  store.accountId = null;
  store.loadedFor = null;
  store.loadingFor = null;
}

/* ---- Supabase load (account sessions) ---- */

function loadRemoteState(userId) {
  var q = function (table, orderCol, asc) {
    return supabase.from(table).select("*").eq("user_id", userId).order(orderCol, { ascending: asc });
  };
  return Promise.all([
    q("projects", "created_at", true),
    q("tasks", "created_at", false),
    q("goals", "created_at", true),
    q("milestones", "created_at", true),
    q("habits", "created_at", true),
    q("check_ins", "date", true),
    q("focus_sessions", "started_at", false),
    q("notes", "updated_at", false),
  ]).then(function (res) {
    var labels = ["projects", "tasks", "goals", "milestones", "habits", "check_ins", "focus_sessions", "notes"];
    res.forEach(function (r, i) {
      if (r.error) console.error("[velora] failed to load " + labels[i] + ":", r.error.message);
    });
    var rows = function (i) { return res[i].data || []; };

    var milestonesByGoal = new Map();
    rows(3).forEach(function (m) {
      var list = milestonesByGoal.get(m.goal_id) || [];
      list.push({ id: m.id, title: m.title, done: m.done });
      milestonesByGoal.set(m.goal_id, list);
    });

    return {
      version: 1,
      projects: rows(0).map(function (p) {
        return { id: p.id, name: p.name, description: p.description || "", color: p.color, archived: p.archived, createdAt: p.created_at };
      }),
      tasks: rows(1).map(function (t) {
        return { id: t.id, title: t.title, notes: t.notes || "", priority: t.priority, dueDate: t.due_date, completed: t.completed, projectId: t.project_id, list: "inbox", createdAt: t.created_at };
      }),
      goals: rows(2).map(function (g) {
        return { id: g.id, title: g.title, description: g.description || "", targetDate: g.target_date, milestones: milestonesByGoal.get(g.id) || [], createdAt: g.created_at };
      }),
      habits: rows(4).map(function (h) {
        return { id: h.id, name: h.name, frequency: h.frequency, createdAt: h.created_at };
      }),
      checkIns: rows(5).map(function (c) {
        return { id: c.id, habitId: c.habit_id, date: c.date, done: c.done };
      }),
      focusSessions: rows(6).map(function (s) {
        return { id: s.id, taskId: s.task_id, startedAt: s.started_at, minutes: s.minutes, completed: s.completed, createdAt: s.created_at };
      }),
      notes: rows(7).map(function (n) {
        return { id: n.id, title: n.title || "", body: n.body || "", pinned: n.pinned, createdAt: n.created_at, updatedAt: n.updated_at };
      }),
    };
  });
}

function ensureRemoteLoad(userId) {
  if (store.loadedFor === userId || store.loadingFor === userId) return;
  store.loadingFor = userId;
  loadRemoteState(userId)
    .then(function (remote) {
      if (store.loadingFor !== userId) return; // session changed mid-load
      store.loadingFor = null;
      store.loadedFor = userId;
      var s = currentSession();
      if (s && s.kind === "account" && s.accountId === userId) {
        store.mode = "account";
        store.accountId = userId;
        store.state = remote;
        renderView();
      }
    })
    .catch(function (err) {
      if (store.loadingFor === userId) store.loadingFor = null;
      console.error("[velora] failed to load account data:", err);
    });
}

/**
 * Fire-and-forget Supabase write-through. The local cache is already
 * updated; a failed write is logged, never thrown into the UI.
 */
function syncWrite(label, run) {
  if (!currentAccountId()) return;
  Promise.resolve()
    .then(run)
    .then(function (result) {
      if (result && result.error) console.error("[velora] sync " + label + " failed:", result.error.message);
    })
    .catch(function (err) {
      console.error("[velora] sync " + label + " failed:", err);
    });
}

/* ---- actions (mirror lib/store.ts `actions`) ---- */

var actions = {
  /* Tasks */
  addTask: function (input) {
    var task = {
      id: uid(),
      title: String(input.title || "").trim(),
      notes: input.notes || "",
      priority: input.priority || "medium",
      dueDate: input.dueDate != null ? input.dueDate : null,
      completed: false,
      projectId: input.projectId != null ? input.projectId : null,
      list: input.list || "inbox",
      createdAt: nowISO(),
    };
    var prev = ensureState();
    setState(Object.assign({}, prev, { tasks: [task].concat(prev.tasks) }));
    var userId = currentAccountId();
    if (userId) {
      syncWrite("addTask", function () {
        return supabase.from("tasks").insert({
          id: task.id, user_id: userId, project_id: task.projectId, title: task.title,
          notes: task.notes, priority: task.priority, due_date: task.dueDate,
          completed: task.completed, created_at: task.createdAt,
        });
      });
    }
    return task;
  },

  updateTask: function (id, patch) {
    var prev = ensureState();
    setState(Object.assign({}, prev, {
      tasks: prev.tasks.map(function (t) { return t.id === id ? Object.assign({}, t, patch) : t; }),
    }));
    var row = {};
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.notes !== undefined) row.notes = patch.notes;
    if (patch.priority !== undefined) row.priority = patch.priority;
    if (patch.dueDate !== undefined) row.due_date = patch.dueDate;
    if (patch.completed !== undefined) row.completed = patch.completed;
    if (patch.projectId !== undefined) row.project_id = patch.projectId;
    if (Object.keys(row).length > 0) {
      syncWrite("updateTask", function () { return supabase.from("tasks").update(row).eq("id", id); });
    }
  },

  toggleTask: function (id) {
    var current = ensureState().tasks.find(function (t) { return t.id === id; });
    var prev = ensureState();
    setState(Object.assign({}, prev, {
      tasks: prev.tasks.map(function (t) { return t.id === id ? Object.assign({}, t, { completed: !t.completed }) : t; }),
    }));
    if (current) {
      syncWrite("toggleTask", function () {
        return supabase.from("tasks").update({ completed: !current.completed }).eq("id", id);
      });
    }
  },

  deleteTask: function (id) {
    var prev = ensureState();
    setState(Object.assign({}, prev, { tasks: prev.tasks.filter(function (t) { return t.id !== id; }) }));
    syncWrite("deleteTask", function () { return supabase.from("tasks").delete().eq("id", id); });
  },

  /* Projects */
  addProject: function (input) {
    var project = {
      id: uid(),
      name: String(input.name || "").trim(),
      description: input.description || "",
      color: input.color || PROJECT_COLORS[0],
      archived: false,
      createdAt: nowISO(),
    };
    var prev = ensureState();
    setState(Object.assign({}, prev, { projects: prev.projects.concat([project]) }));
    var userId = currentAccountId();
    if (userId) {
      syncWrite("addProject", function () {
        return supabase.from("projects").insert({
          id: project.id, user_id: userId, name: project.name, description: project.description,
          color: project.color, archived: project.archived, created_at: project.createdAt,
        });
      });
    }
    return project;
  },

  updateProject: function (id, patch) {
    var prev = ensureState();
    setState(Object.assign({}, prev, {
      projects: prev.projects.map(function (p) { return p.id === id ? Object.assign({}, p, patch) : p; }),
    }));
    var row = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.description !== undefined) row.description = patch.description;
    if (patch.color !== undefined) row.color = patch.color;
    if (patch.archived !== undefined) row.archived = patch.archived;
    if (Object.keys(row).length > 0) {
      syncWrite("updateProject", function () { return supabase.from("projects").update(row).eq("id", id); });
    }
  },

  deleteProject: function (id) {
    var prev = ensureState();
    setState(Object.assign({}, prev, {
      projects: prev.projects.filter(function (p) { return p.id !== id; }),
      tasks: prev.tasks.map(function (t) { return t.projectId === id ? Object.assign({}, t, { projectId: null }) : t; }),
    }));
    syncWrite("deleteProject", function () { return supabase.from("projects").delete().eq("id", id); });
  },

  /* Goals + milestones */
  addGoal: function (input) {
    var goal = {
      id: uid(),
      title: String(input.title || "").trim(),
      description: input.description || "",
      targetDate: input.targetDate != null ? input.targetDate : null,
      milestones: [],
      createdAt: nowISO(),
    };
    var prev = ensureState();
    setState(Object.assign({}, prev, { goals: prev.goals.concat([goal]) }));
    var userId = currentAccountId();
    if (userId) {
      syncWrite("addGoal", function () {
        return supabase.from("goals").insert({
          id: goal.id, user_id: userId, title: goal.title, description: goal.description,
          target_date: goal.targetDate, created_at: goal.createdAt,
        });
      });
    }
    return goal;
  },

  deleteGoal: function (id) {
    var prev = ensureState();
    setState(Object.assign({}, prev, { goals: prev.goals.filter(function (g) { return g.id !== id; }) }));
    syncWrite("deleteGoal", function () { return supabase.from("goals").delete().eq("id", id); });
  },

  addMilestone: function (goalId, title) {
    var milestone = { id: uid(), title: String(title || "").trim(), done: false };
    var prev = ensureState();
    setState(Object.assign({}, prev, {
      goals: prev.goals.map(function (g) {
        return g.id === goalId ? Object.assign({}, g, { milestones: g.milestones.concat([milestone]) }) : g;
      }),
    }));
    var userId = currentAccountId();
    if (userId) {
      syncWrite("addMilestone", function () {
        return supabase.from("milestones").insert({
          id: milestone.id, user_id: userId, goal_id: goalId, title: milestone.title, done: milestone.done,
        });
      });
    }
  },

  deleteMilestone: function (goalId, milestoneId) {
    var prev = ensureState();
    setState(Object.assign({}, prev, {
      goals: prev.goals.map(function (g) {
        return g.id === goalId
          ? Object.assign({}, g, { milestones: g.milestones.filter(function (m) { return m.id !== milestoneId; }) })
          : g;
      }),
    }));
    syncWrite("deleteMilestone", function () { return supabase.from("milestones").delete().eq("id", milestoneId); });
  },

  toggleMilestone: function (goalId, milestoneId) {
    var goal = ensureState().goals.find(function (g) { return g.id === goalId; });
    var milestone = goal ? goal.milestones.find(function (m) { return m.id === milestoneId; }) : null;
    var prev = ensureState();
    setState(Object.assign({}, prev, {
      goals: prev.goals.map(function (g) {
        return g.id === goalId
          ? Object.assign({}, g, {
              milestones: g.milestones.map(function (m) {
                return m.id === milestoneId ? Object.assign({}, m, { done: !m.done }) : m;
              }),
            })
          : g;
      }),
    }));
    if (milestone) {
      syncWrite("toggleMilestone", function () {
        return supabase.from("milestones").update({ done: !milestone.done }).eq("id", milestoneId);
      });
    }
  },

  /* Habits + check-ins */
  addHabit: function (input) {
    var habit = { id: uid(), name: String(input.name || "").trim(), frequency: input.frequency || "daily", createdAt: nowISO() };
    var prev = ensureState();
    setState(Object.assign({}, prev, { habits: prev.habits.concat([habit]) }));
    var userId = currentAccountId();
    if (userId) {
      syncWrite("addHabit", function () {
        return supabase.from("habits").insert({
          id: habit.id, user_id: userId, name: habit.name, frequency: habit.frequency, created_at: habit.createdAt,
        });
      });
    }
    return habit;
  },

  deleteHabit: function (id) {
    var prev = ensureState();
    setState(Object.assign({}, prev, {
      habits: prev.habits.filter(function (h) { return h.id !== id; }),
      checkIns: prev.checkIns.filter(function (c) { return c.habitId !== id; }),
    }));
    syncWrite("deleteHabit", function () { return supabase.from("habits").delete().eq("id", id); });
  },

  toggleCheckIn: function (habitId, date) {
    date = date || todayKey();
    var existing = ensureState().checkIns.find(function (c) { return c.habitId === habitId && c.date === date; });
    if (existing) {
      var prev = ensureState();
      setState(Object.assign({}, prev, {
        checkIns: prev.checkIns.map(function (c) { return c.id === existing.id ? Object.assign({}, c, { done: !c.done }) : c; }),
      }));
      syncWrite("toggleCheckIn", function () {
        return supabase.from("check_ins").update({ done: !existing.done }).eq("id", existing.id);
      });
      return;
    }
    var checkIn = { id: uid(), habitId: habitId, date: date, done: true };
    var prev2 = ensureState();
    setState(Object.assign({}, prev2, { checkIns: prev2.checkIns.concat([checkIn]) }));
    var userId = currentAccountId();
    if (userId) {
      syncWrite("toggleCheckIn", function () {
        return supabase.from("check_ins").insert({
          id: checkIn.id, user_id: userId, habit_id: habitId, date: date, done: true,
        });
      });
    }
  },

  /* Focus sessions */
  addFocusSession: function (input) {
    var session = {
      id: uid(),
      taskId: input.taskId != null ? input.taskId : null,
      startedAt: input.startedAt || nowISO(),
      minutes: input.minutes,
      completed: input.completed !== undefined ? input.completed : true,
      createdAt: nowISO(),
    };
    var prev = ensureState();
    setState(Object.assign({}, prev, { focusSessions: [session].concat(prev.focusSessions) }));
    var userId = currentAccountId();
    if (userId) {
      syncWrite("addFocusSession", function () {
        return supabase.from("focus_sessions").insert({
          id: session.id, user_id: userId, task_id: session.taskId, minutes: session.minutes,
          completed: session.completed, started_at: session.startedAt, created_at: session.createdAt,
        });
      });
    }
    return session;
  },

  /* Notes */
  addNote: function (input) {
    input = input || {};
    var stamp = nowISO();
    var note = {
      id: uid(),
      title: String(input.title || "").trim(),
      body: input.body || "",
      pinned: false,
      createdAt: stamp,
      updatedAt: stamp,
    };
    var prev = ensureState();
    setState(Object.assign({}, prev, { notes: [note].concat(prev.notes) }));
    var userId = currentAccountId();
    if (userId) {
      syncWrite("addNote", function () {
        return supabase.from("notes").insert({
          id: note.id, user_id: userId, title: note.title, body: note.body, pinned: note.pinned,
          created_at: note.createdAt, updated_at: note.updatedAt,
        });
      });
    }
    return note;
  },

  /* silent=true updates state + persistence without a re-render (used by
     the note editor so typing never loses focus or caret position). */
  updateNote: function (id, patch, silent) {
    var updatedAt = nowISO();
    var prev = ensureState();
    var next = Object.assign({}, prev, {
      notes: prev.notes.map(function (n) {
        return n.id === id ? Object.assign({}, n, patch, { updatedAt: updatedAt }) : n;
      }),
    });
    if (silent) {
      store.state = next;
      if (store.mode === "demo") {
        try { localStorage.setItem(DEMO_KEY, JSON.stringify(next)); } catch (e) { /* ignore */ }
      }
    } else {
      setState(next);
    }
    var row = { updated_at: updatedAt };
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.body !== undefined) row.body = patch.body;
    if (patch.pinned !== undefined) row.pinned = patch.pinned;
    syncWrite("updateNote", function () { return supabase.from("notes").update(row).eq("id", id); });
    return updatedAt;
  },

  deleteNote: function (id) {
    var prev = ensureState();
    setState(Object.assign({}, prev, { notes: prev.notes.filter(function (n) { return n.id !== id; }) }));
    syncWrite("deleteNote", function () { return supabase.from("notes").delete().eq("id", id); });
  },

  togglePinNote: function (id) {
    var current = ensureState().notes.find(function (n) { return n.id === id; });
    var prev = ensureState();
    setState(Object.assign({}, prev, {
      notes: prev.notes.map(function (n) { return n.id === id ? Object.assign({}, n, { pinned: !n.pinned }) : n; }),
    }));
    if (current) {
      syncWrite("togglePinNote", function () {
        return supabase.from("notes").update({ pinned: !current.pinned }).eq("id", id);
      });
    }
  },
};

/* ---- computed helpers (mirror lib/store.ts) ---- */

function projectProgress(state, projectId) {
  var inProject = state.tasks.filter(function (t) { return t.projectId === projectId; });
  var done = inProject.filter(function (t) { return t.completed; }).length;
  var total = inProject.length;
  return { done: done, total: total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

function goalProgress(goal) {
  var total = goal.milestones.length;
  var done = goal.milestones.filter(function (m) { return m.done; }).length;
  return { done: done, total: total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

function isHabitDoneOn(state, habitId, date) {
  return state.checkIns.some(function (c) { return c.habitId === habitId && c.date === date && c.done; });
}

function habitStreak(state, habitId) {
  var doneDates = new Set(
    state.checkIns.filter(function (c) { return c.habitId === habitId && c.done; }).map(function (c) { return c.date; })
  );
  var streak = 0;
  var cursor = new Date();
  if (!doneDates.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (doneDates.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

var PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

function byPriorityThenDate(a, b) {
  var byPriority = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
  if (byPriority !== 0) return byPriority;
  var ad = a.dueDate || "9999-12-31";
  var bd = b.dueDate || "9999-12-31";
  if (ad !== bd) return ad < bd ? -1 : 1;
  return a.createdAt < b.createdAt ? -1 : 1;
}

function getTodayTasks(state) {
  var today = todayKey();
  return state.tasks
    .filter(function (t) { return !t.completed && t.dueDate !== null && t.dueDate <= today; })
    .sort(function (a, b) {
      if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    });
}

function getActiveProjects(state) {
  return state.projects.filter(function (p) { return !p.archived; });
}

function dueLabel(task) {
  if (!task.dueDate) return { text: "No date", tone: "none" };
  var today = todayKey();
  var pretty = parseKey(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (task.dueDate < today) return { text: "Overdue · " + pretty, tone: "overdue" };
  if (task.dueDate === today) return { text: "Today", tone: "today" };
  if (task.dueDate === todayKey(1)) return { text: "Tomorrow", tone: "soon" };
  return { text: pretty, tone: "future" };
}

function projectByIdMap(state) {
  var map = new Map();
  state.projects.forEach(function (p) { map.set(p.id, p); });
  return map;
}

/* ------------------------------------------------- 4. auth ------------ */
/*
 * Accounts & sessions (Supabase Auth), mirroring lib/auth.ts:
 *  - Demo    — local flag in localStorage; no Supabase involvement.
 *  - Regular / Organization — Supabase accounts; display info comes from
 *    the `profiles` row (created by a DB trigger from sign-up metadata).
 *  - 2-Step Verification — Supabase MFA (TOTP). No recovery codes exist.
 */

var DEMO_SESSION_KEY = "velora-session-v1"; // legacy key, now demo-only

var auth = {
  ready: false,
  demo: false,
  user: null,        // Supabase Auth user
  profile: null,     // profiles row
  mfaPending: false, // password OK but an MFA code (aal2) is still owed
};
var profileFetchFor = null;
var lastSessionKey; // identity key used to reset the store on change

function getSession() {
  if (auth.demo) return { kind: "demo" };
  if (auth.user && !auth.mfaPending) return { kind: "account", accountId: auth.user.id };
  return null;
}

function sessionKey() {
  var s = getSession();
  if (!s) return "none";
  return s.kind === "demo" ? "demo" : "account:" + s.accountId;
}

/** The display account derived from user + profile (metadata fallbacks). */
function currentAccount() {
  var user = auth.user;
  if (!user) return null;
  var profile = auth.profile;
  var meta = user.user_metadata || {};
  function metaName() {
    var keys = ["name", "full_name", "user_name"];
    for (var i = 0; i < keys.length; i++) {
      var v = meta[keys[i]];
      if (typeof v === "string" && v.trim()) return v;
    }
    return "";
  }
  var identityName = "";
  (user.identities || []).some(function (identity) {
    var data = identity.identity_data || {};
    var keys = ["full_name", "name", "user_name"];
    for (var i = 0; i < keys.length; i++) {
      var v = data[keys[i]];
      if (typeof v === "string" && v.trim()) { identityName = v; return true; }
    }
    return false;
  });
  var name =
    (profile && profile.name) ||
    metaName() ||
    identityName ||
    (user.email ? user.email.split("@")[0] : "") ||
    "Account";
  var type =
    (profile && profile.account_type) ||
    (meta.account_type === "organization" ? "organization" : "regular");
  var orgName =
    (profile && profile.org_name) ||
    (typeof meta.org_name === "string" ? meta.org_name : undefined);
  return {
    id: user.id,
    name: name,
    email: user.email || "",
    type: type,
    orgName: type === "organization" ? orgName : undefined,
    createdAt: (profile && profile.created_at) || user.created_at,
  };
}

/* ---- demo flag ---- */

function loadDemoFlag() {
  try {
    var raw = localStorage.getItem(DEMO_SESSION_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      return !!parsed && parsed.kind === "demo";
    }
  } catch (e) { /* storage unavailable */ }
  return false;
}

function persistDemoFlag() {
  try {
    if (auth.demo) localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ kind: "demo" }));
    else localStorage.removeItem(DEMO_SESSION_KEY);
  } catch (e) { /* flag still lives in memory */ }
}

function enterDemo() {
  auth.demo = true;
  persistDemoFlag();
  onAuthChanged();
}

function exitDemo() {
  auth.demo = false;
  persistDemoFlag();
  onAuthChanged();
}

/* ---- supabase plumbing ---- */

function fetchProfile(userId) {
  if (profileFetchFor === userId && auth.profile && auth.profile.id === userId) return Promise.resolve();
  profileFetchFor = userId;
  return supabase
    .from("profiles")
    .select("id, name, account_type, org_name, created_at")
    .eq("id", userId)
    .single()
    .then(function (result) {
      if (profileFetchFor !== userId) return; // superseded
      if (result.error) {
        console.error("[velora] failed to load profile:", result.error.message);
        return;
      }
      auth.profile = result.data;
      renderAll();
    });
}

function refreshMfaPending() {
  if (!auth.user) {
    if (auth.mfaPending) { auth.mfaPending = false; onAuthChanged(); }
    return Promise.resolve();
  }
  return supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(function (result) {
    if (result.error || !result.data) return;
    var pending = result.data.nextLevel === "aal2" && result.data.currentLevel !== "aal2";
    if (pending !== auth.mfaPending) {
      auth.mfaPending = pending;
      onAuthChanged();
    }
  });
}

function handleUser(user) {
  var prevId = auth.user ? auth.user.id : null;
  auth.user = user;
  if (!user) {
    auth.profile = null;
    auth.mfaPending = false;
    profileFetchFor = null;
  } else if (user.id !== prevId) {
    auth.profile = null;
    fetchProfile(user.id);
    refreshMfaPending();
  }
  onAuthChanged();
}

function initAuth() {
  auth.demo = loadDemoFlag();
  supabase.auth.getSession().then(function (result) {
    handleUser(result.data.session ? result.data.session.user : null);
    auth.ready = true;
    if (result.data.session && result.data.session.user) refreshMfaPending();
    renderAll();
  });
  supabase.auth.onAuthStateChange(function (event, session) {
    handleUser(session ? session.user : null);
    if (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "MFA_CHALLENGE_VERIFIED") {
      refreshMfaPending();
    }
    if (event === "SIGNED_OUT") auth.mfaPending = false;
    renderAll();
  });
}

/**
 * Central auth-change hook: when the session IDENTITY changes, the data
 * store drops its cache (so identities never see each other's data) and
 * the whole UI re-renders. Token refreshes keep the same key and are
 * ignored for store purposes.
 */
function onAuthChanged() {
  var key = sessionKey();
  if (key !== lastSessionKey) {
    lastSessionKey = key;
    resetStoreForSession();
    ui.projectId = null;
    ui.editingNoteId = null;
  }
  renderAll();
}

/* ---- sign up / sign in / out ---- */

function signUp(input) {
  var name = (input.name || "").trim();
  var email = (input.email || "").trim();
  if (!name) return Promise.resolve({ status: "error", message: "Please enter your name." });
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Promise.resolve({ status: "error", message: "Please enter a valid email address." });
  }
  if (!input.password || input.password.length < 6) {
    return Promise.resolve({ status: "error", message: "Password must be at least 6 characters." });
  }
  if (input.type === "organization" && !(input.orgName || "").trim()) {
    return Promise.resolve({ status: "error", message: "Please enter your organization name." });
  }
  return supabase.auth
    .signUp({
      email: email,
      password: input.password,
      options: {
        data: {
          name: name,
          account_type: input.type,
          org_name: input.type === "organization" ? input.orgName.trim() : null,
        },
      },
    })
    .then(function (result) {
      if (result.error) return { status: "error", message: friendlyAuthError(result.error.message) };
      var data = result.data;
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return { status: "error", message: "An account with this email already exists. Try signing in." };
      }
      if (!data.session) {
        return {
          status: "confirm-email",
          email: email,
          message: "Account created — check your email to confirm your account, then sign in.",
        };
      }
      return { status: "signed-in" };
    });
}

function resendVerificationEmail(email) {
  var clean = (email || "").trim();
  if (!clean) return Promise.resolve({ ok: false, message: "Enter your email address first." });
  return supabase.auth.resend({ type: "signup", email: clean }).then(function (result) {
    if (result.error) return { ok: false, message: friendlyAuthError(result.error.message) };
    return { ok: true };
  });
}

function signIn(email, password) {
  return supabase.auth
    .signInWithPassword({ email: (email || "").trim(), password: password })
    .then(function (result) {
      if (result.error) {
        if (result.error.message.toLowerCase().indexOf("email not confirmed") !== -1) {
          return { status: "email-not-confirmed", email: (email || "").trim() };
        }
        return { status: "error", message: friendlyAuthError(result.error.message) };
      }
      return refreshMfaPending().then(function () {
        return auth.mfaPending ? { status: "needs-mfa" } : { status: "ok" };
      });
    });
}

function signOut() {
  auth.demo = false;
  persistDemoFlag();
  return supabase.auth.signOut().then(function () {
    auth.user = null;
    auth.profile = null;
    auth.mfaPending = false;
    profileFetchFor = null;
    onAuthChanged();
  });
}

/* ---- social sign-in & linking (GitHub only) ---- */

function signInWithProvider(provider) {
  return supabase.auth
    .signInWithOAuth({ provider: provider, options: { redirectTo: appUrl() } })
    .then(function (result) {
      if (result.error) return { ok: false, message: friendlyAuthError(result.error.message) };
      return { ok: true };
    });
}

function getIdentities() {
  return supabase.auth.getUser().then(function (result) {
    if (result.error || !result.data.user) {
      if (result.error) console.error("[velora] getUser failed:", result.error.message);
      return { identities: [], error: "Could not load your connected accounts." };
    }
    return { identities: result.data.user.identities || [], error: null };
  });
}

function linkProvider(provider) {
  return supabase.auth
    .linkIdentity({ provider: provider, options: { redirectTo: appUrl() + "#/settings" } })
    .then(function (result) {
      if (result.error) return { ok: false, message: friendlyAuthError(result.error.message) };
      return { ok: true };
    });
}

function unlinkProvider(identity) {
  return supabase.auth.unlinkIdentity(identity).then(function (result) {
    if (result.error) return { ok: false, message: friendlyAuthError(result.error.message) };
    return { ok: true };
  });
}

/* ---- 2-Step Verification (Supabase MFA / TOTP) ---- */

function getVerifiedTotpFactor() {
  return supabase.auth.mfa.listFactors().then(function (result) {
    if (result.error || !result.data) {
      if (result.error) console.error("[velora] listFactors failed:", result.error.message);
      return null;
    }
    var all = result.data.all || [];
    var factor =
      all.find(function (f) { return f.factor_type === "totp" && f.status === "verified"; }) ||
      (result.data.totp || []).find(function (f) { return f.status === "verified"; });
    if (!factor) return null;
    return { id: factor.id, friendlyName: factor.friendly_name || null };
  });
}

function challengeAndVerify(factorId, code) {
  var clean = (code || "").trim();
  if (!/^\d{6}$/.test(clean)) {
    return Promise.resolve({ ok: false, message: "Enter the 6-digit code from your authenticator app." });
  }
  return supabase.auth.mfa.challenge({ factorId: factorId }).then(function (challenge) {
    if (challenge.error || !challenge.data) {
      return { ok: false, message: friendlyAuthError(challenge.error ? challenge.error.message : "Could not start verification.") };
    }
    return supabase.auth.mfa
      .verify({ factorId: factorId, challengeId: challenge.data.id, code: clean })
      .then(function (verifyResult) {
        if (verifyResult.error) {
          return { ok: false, message: "That code isn't valid. Check your authenticator app and try again." };
        }
        auth.mfaPending = false;
        onAuthChanged();
        return { ok: true };
      });
  });
}

function verifyMfaSignIn(code) {
  return getVerifiedTotpFactor().then(function (factor) {
    if (!factor) return { ok: false, message: "No authenticator is set up on this account." };
    return challengeAndVerify(factor.id, code);
  });
}

function enrollTotp() {
  return supabase.auth.mfa.listFactors().then(function (existing) {
    var unverified = ((existing.data && existing.data.all) || []).filter(function (f) {
      return f.factor_type === "totp" && f.status === "unverified";
    });
    var chain = Promise.resolve();
    unverified.forEach(function (f) {
      chain = chain.then(function () { return supabase.auth.mfa.unenroll({ factorId: f.id }); });
    });
    return chain.then(function () {
      return supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator app", issuer: "VELORA" });
    });
  }).then(function (result) {
    if (result.error || !result.data) {
      return { ok: false, message: friendlyAuthError(result.error ? result.error.message : "Could not start setup.") };
    }
    return {
      ok: true,
      factorId: result.data.id,
      qrCode: result.data.totp.qr_code,
      secret: result.data.totp.secret,
      uri: result.data.totp.uri,
    };
  });
}

function confirmTotpEnrollment(factorId, code) {
  return challengeAndVerify(factorId, code);
}

function cancelTotpEnrollment(factorId) {
  return supabase.auth.mfa.unenroll({ factorId: factorId }).then(function (result) {
    if (result.error) console.error("[velora] cancel enroll failed:", result.error.message);
  });
}

function disableTotp(factorId, code) {
  return challengeAndVerify(factorId, code).then(function (verified) {
    if (!verified.ok) {
      return { ok: false, message: "That code isn't valid, so 2-Step Verification stays on." };
    }
    return supabase.auth.mfa.unenroll({ factorId: factorId }).then(function (result) {
      if (result.error) return { ok: false, message: friendlyAuthError(result.error.message) };
      return { ok: true };
    });
  });
}

/* ---- password change ---- */

function changePassword(currentPassword, newPassword) {
  var email = auth.user ? auth.user.email : null;
  if (!email) return Promise.resolve({ ok: false, message: "You are not signed in." });
  if (!newPassword || newPassword.length < 6) {
    return Promise.resolve({ ok: false, message: "New password must be at least 6 characters." });
  }
  return supabase.auth
    .signInWithPassword({ email: email, password: currentPassword })
    .then(function (reauth) {
      if (reauth.error) return { ok: false, message: "Your current password is incorrect." };
      return supabase.auth.updateUser({ password: newPassword }).then(function (result) {
        if (result.error) return { ok: false, message: friendlyAuthError(result.error.message) };
        return refreshMfaPending().then(function () { return { ok: true }; });
      });
    });
}

function friendlyAuthError(message) {
  var m = String(message || "").toLowerCase();
  if (m.indexOf("provider is not enabled") !== -1 || m.indexOf("unsupported provider") !== -1) {
    return "That social sign-in isn't switched on yet — it needs activating in Supabase first. Email sign-in still works.";
  }
  if (m.indexOf("manual linking") !== -1) {
    return "Account linking isn't enabled yet — it needs “Allow manual linking” turned on in Supabase (Authentication settings).";
  }
  if (m.indexOf("identity") !== -1 && m.indexOf("already") !== -1) {
    return "That account is already linked to a different VELORA user.";
  }
  if (m.indexOf("invalid login credentials") !== -1) {
    return "Email or password doesn't match our records.";
  }
  if (m.indexOf("email not confirmed") !== -1) {
    return "Please confirm your email first — check your inbox for the confirmation link, then sign in.";
  }
  if (m.indexOf("user already registered") !== -1) {
    return "An account with this email already exists. Try signing in.";
  }
  if (m.indexOf("password should be at least") !== -1) {
    return "Password must be at least 6 characters.";
  }
  if (m.indexOf("rate limit") !== -1 || m.indexOf("too many") !== -1) {
    return "Too many attempts — please wait a moment and try again.";
  }
  return message;
}

/* ------------------------------------- 5. UI state + rendering ---------- */

/** View-local UI state (form drafts survive re-renders where it matters). */
var ui = {
  route: "dashboard",
  // welcome
  w: {
    openCard: null, // "demo" | "regular" | "organization" | null
    name: "", orgName: "", email: "", password: "",
    createError: "", creating: false,
    verifyEmail: null,
    signInEmail: "", signInPassword: "", signInError: "", signingIn: false,
    totpCode: "", totpError: "", verifying: false,
    oauthBusy: false, oauthError: "", oauthNotice: "", oauthBounce: null,
    resendState: "idle", resendMessage: "", resendCooldown: 0,
  },
  // tasks
  taskFilter: "all",
  // notes
  notesQuery: "",
  editingNoteId: null,
  noteDraft: null, // { id, title, body } while editing
  // projects
  projectId: null, // selected project (detail view)
  showArchived: false,
  projectColor: PROJECT_COLORS[0],
  // calendar
  calCursor: null, // Date at month start
  calSelected: null, // yyyy-mm-dd
  // goals
  expandedGoals: {}, // goalId -> true
  // settings
  settings: {
    factor: null, factorLoading: true, factorLoadedFor: null,
    setup: null, setupCode: "", setupError: "", setupBusy: false,
    disableCode: "", disableError: "", disableBusy: false, mfaMessage: "",
    identities: null, identitiesError: "", linkBusy: null, linkMessage: "", linkOk: false,
    currentPw: "", newPw: "", pwMessage: "", pwOk: false, pwBusy: false,
  },
  // confirm-delete widget state: key -> true while asking "Delete?"
  confirming: {},
};

var ROUTES = ["dashboard", "tasks", "notes", "projects", "calendar", "goals", "habits", "focus", "team", "settings"];
var TITLES = {
  dashboard: "Dashboard", tasks: "Tasks", notes: "Notes", projects: "Projects",
  calendar: "Calendar", goals: "Goals", habits: "Habits", focus: "Focus Mode",
  team: "Team", settings: "Settings",
};
var NAV_ITEMS = [
  { route: "dashboard", label: "Dashboard", icon: "▦" },
  { route: "tasks", label: "Tasks", icon: "✓" },
  { route: "notes", label: "Notes", icon: "✎" },
  { route: "projects", label: "Projects", icon: "▤" },
  { route: "calendar", label: "Calendar", icon: "▩" },
  { route: "goals", label: "Goals", icon: "◎" },
  { route: "habits", label: "Habits", icon: "↻" },
  { route: "focus", label: "Focus Mode", icon: "◉" },
];
var TEAM_ITEM = { route: "team", label: "Team", icon: "◫" };
var SETTINGS_ITEM = { route: "settings", label: "Settings", icon: "⚙" };

function routeFromHash() {
  var h = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  return ROUTES.indexOf(h) !== -1 ? h : "dashboard";
}

/** Top-level render: pick the screen (loading / welcome / shell). */
function renderAll() {
  var loadingEl = document.getElementById("screen-loading");
  var welcomeEl = document.getElementById("screen-welcome");
  var shellEl = document.getElementById("screen-shell");
  if (!loadingEl) return; // DOM not ready yet

  if (!auth.ready) {
    loadingEl.hidden = false;
    welcomeEl.hidden = true;
    shellEl.hidden = true;
    return;
  }
  loadingEl.hidden = true;

  var session = getSession();
  if (!session) {
    welcomeEl.hidden = false;
    shellEl.hidden = true;
    renderWelcome();
    return;
  }
  welcomeEl.hidden = true;
  shellEl.hidden = false;
  renderChrome();
  renderView();
}

/** Re-render sidebar + topbar + demo banner (session or route changed). */
function renderChrome() {
  renderSidebar();
  renderTopbar();
  var slot = document.getElementById("demo-banner-slot");
  var session = getSession();
  if (session && session.kind === "demo") {
    slot.innerHTML =
      '<div class="demo-banner"><p><strong>Demo mode</strong> — this tutorial workspace has sample data so you can see how VELORA works. Your real account starts empty.</p>' +
      '<button type="button" class="btn-ghost" style="padding:6px 12px;font-size:14px" data-action="exit-demo">Exit demo</button></div>';
  } else {
    slot.innerHTML = "";
  }
}

function renderSidebar() {
  var el = document.getElementById("sidebar");
  var session = getSession();
  var account = currentAccount();
  var showTeam =
    (session && session.kind === "demo") ||
    (session && session.kind === "account" && account && account.type === "organization");
  var items = NAV_ITEMS.concat(showTeam ? [TEAM_ITEM, SETTINGS_ITEM] : [SETTINGS_ITEM]);

  var identityTitle = "", identitySub = "";
  if (session && session.kind === "demo") {
    identityTitle = "Demo workspace";
    identitySub = "Tutorial · sample data";
  } else if (account && account.type === "organization") {
    identityTitle = account.orgName || "Organization";
    identitySub = "Organization · " + account.name;
  } else if (account) {
    identityTitle = account.name;
    identitySub = "Regular account";
  }

  var html =
    '<div class="brand"><img src="logo-mark.svg" alt="VELORA logo" width="42" height="42" />' +
    '<div><p class="brand-name silver-text">VELORA</p>' +
    '<p class="brand-sub">All-in-One Super Platform</p></div></div>';
  if (identityTitle) {
    html +=
      '<div class="identity-box"><p class="identity-title">' + esc(identityTitle) + "</p>" +
      '<p class="identity-sub">' + esc(identitySub) + "</p></div>";
  }
  html += '<nav class="nav" aria-label="Productivity Hub">';
  items.forEach(function (item) {
    html +=
      '<a href="#/' + item.route + '" class="nav-link' + (ui.route === item.route ? " active" : "") + '">' +
      '<span class="nav-icon" aria-hidden="true">' + item.icon + "</span>" + esc(item.label) + "</a>";
  });
  html += "</nav>";
  html += '<div class="sidebar-foot"><p>Phase 1 · Productivity Hub</p></div>';
  el.innerHTML = html;
}

function renderTopbar() {
  var el = document.getElementById("topbar");
  var session = getSession();
  var account = currentAccount();
  var isDemo = !!session && session.kind === "demo";
  var displayName = isDemo ? "Demo workspace" : account ? account.name : "";
  var initial = isDemo ? "D" : account && account.name ? account.name.trim().charAt(0).toUpperCase() : "V";
  var today = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });

  el.innerHTML =
    "<div><h1 class=\"topbar-title\">" + esc(TITLES[ui.route] || "VELORA") + "</h1>" +
    '<p class="topbar-date">' + esc(today) + "</p></div>" +
    '<div class="topbar-right">' +
      '<div class="search-wrap" id="search-wrap">' +
        '<input type="search" id="global-search" class="glass-input search-input" placeholder="Search…" aria-label="Search tasks, notes, projects, goals and habits" autocomplete="off" />' +
        '<div id="search-dropdown-slot"></div>' +
      "</div>" +
      (displayName ? '<span class="user-name">' + esc(displayName) + "</span>" : "") +
      '<div class="avatar" aria-label="User avatar">' + esc(initial) + "</div>" +
      '<button type="button" class="btn-ghost" style="padding:8px 12px;font-size:14px" data-action="' +
        (isDemo ? "exit-demo" : "sign-out") + '">' + (isDemo ? "Exit demo" : "Sign out") + "</button>" +
    "</div>";
}

/** Re-render only the current module view (data changed). */
function renderView() {
  var shellEl = document.getElementById("screen-shell");
  if (!shellEl || shellEl.hidden) return;
  renderSidebarActive();
  var titleEl = document.querySelector(".topbar-title");
  if (titleEl) titleEl.textContent = TITLES[ui.route] || "VELORA";

  var view = document.getElementById("view");
  var session = getSession();
  if (!session) return;
  if (!dataReady()) {
    view.innerHTML =
      '<div class="view-loading"><p class="pulse text-sm" style="letter-spacing:.02em;color:var(--text-secondary)">Loading your workspace…</p></div>';
    return;
  }
  var state = ensureState();
  var renderers = {
    dashboard: viewDashboard, tasks: viewTasks, notes: viewNotes, projects: viewProjects,
    calendar: viewCalendar, goals: viewGoals, habits: viewHabits, focus: viewFocus,
    team: viewTeam, settings: viewSettings,
  };
  view.innerHTML = renderers[ui.route](state);
  if (ui.route === "settings") afterRenderSettings();
  if (ui.route === "focus") afterRenderFocus();
}

function renderSidebarActive() {
  var links = document.querySelectorAll(".nav-link");
  links.forEach(function (link) {
    var href = link.getAttribute("href") || "";
    var route = href.replace("#/", "");
    link.classList.toggle("active", route === ui.route);
  });
}

/* ---- shared HTML builders ---- */

function glassCard(opts, bodyHtml) {
  opts = opts || {};
  var cls = opts.strong ? "glass-panel-strong" : "glass-panel";
  var html = '<section class="' + cls + " card " + (opts.className || "") + '">';
  if (opts.title || opts.actionHtml) {
    html += '<header class="card-header"><div>';
    if (opts.title) html += '<h2 class="card-title">' + esc(opts.title) + "</h2>";
    if (opts.subtitle) html += '<p class="card-subtitle">' + esc(opts.subtitle) + "</p>";
    html += "</div>" + (opts.actionHtml || "") + "</header>";
  }
  html += bodyHtml + "</section>";
  return html;
}

var ringCounter = 0;
function progressRing(value, size, strokeWidth) {
  size = size || 72;
  strokeWidth = strokeWidth || 7;
  var clamped = Math.max(0, Math.min(100, value));
  var radius = (size - strokeWidth) / 2;
  var circumference = 2 * Math.PI * radius;
  var offset = circumference - (clamped / 100) * circumference;
  ringCounter += 1;
  var gid = "velora-ring-" + ringCounter;
  return (
    '<div class="ring-wrap" style="width:' + size + "px;height:" + size + 'px" role="img" aria-label="' + Math.round(clamped) + '% complete">' +
    '<svg width="' + size + '" height="' + size + '"><defs><linearGradient id="' + gid + '" x1="0%" y1="0%" x2="100%" y2="100%">' +
    '<stop offset="0%" stop-color="#e5e5e5" /><stop offset="100%" stop-color="#8e8e93" /></linearGradient></defs>' +
    '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + radius + '" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="' + strokeWidth + '" />' +
    '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + radius + '" fill="none" stroke="url(#' + gid + ')" stroke-width="' + strokeWidth + '" stroke-linecap="round" stroke-dasharray="' + circumference + '" stroke-dashoffset="' + offset + '" style="transition:stroke-dashoffset .5s" />' +
    "</svg>" +
    '<span class="ring-label">' + Math.round(clamped) + "%</span></div>"
  );
}

function progressBar(percent, color) {
  var fill = color
    ? 'style="width:' + percent + "%;background:" + esc(color) + '"'
    : 'style="width:' + percent + '%"';
  var fillCls = color ? "" : " progress-fill";
  return (
    '<div class="progress-track" role="progressbar" aria-valuenow="' + percent + '" aria-valuemin="0" aria-valuemax="100">' +
    '<div class="' + (color ? "" : "progress-fill") + '" ' + fill + '></div></div>'
  );
}

/** Two-step inline delete confirm (no window.confirm). */
function confirmDeleteHtml(key, opts) {
  opts = opts || {};
  var label = opts.label || "Delete";
  var prompt = opts.prompt || "Delete?";
  var action = opts.action;
  var dataAttrs = opts.dataAttrs || "";
  if (ui.confirming[key]) {
    return (
      '<span class="confirm-delete"><span class="prompt">' + esc(prompt) + "</span>" +
      '<button type="button" class="btn-confirm-yes" data-action="' + action + '" ' + dataAttrs + ">Yes, delete</button>" +
      '<button type="button" class="btn-confirm-no" data-action="confirm-cancel" data-key="' + esc(key) + '">Cancel</button></span>'
    );
  }
  return (
    '<button type="button" class="btn-danger-ghost btn-small" data-action="confirm-ask" data-key="' + esc(key) + '">' +
    esc(label) + "</button>"
  );
}

var PRIORITY_BADGE = { high: "badge-priority-high", medium: "badge-priority-medium", low: "badge-priority-low" };

function taskRowHtml(task, project, opts) {
  opts = opts || {};
  var due = dueLabel(task);
  var html =
    '<li class="task-row' + (task.completed ? " is-done" : "") + '">' +
    '<input type="checkbox" class="velora-check" data-action-change="toggle-task" data-id="' + task.id + '"' +
    (task.completed ? " checked" : "") +
    ' aria-label="' + (task.completed ? "Reopen" : "Complete") + " &quot;" + esc(task.title) + '&quot;" />' +
    '<span class="task-title' + (task.completed ? " text-secondary strike" : "") + '" title="' + esc(task.title) + '">' + esc(task.title) + "</span>";
  if (project) {
    html +=
      '<span class="task-project"><span class="dot" style="background:' + esc(project.color) + '"></span>' +
      '<span class="task-project-name">' + esc(project.name) + "</span></span>";
  }
  html += '<span class="badge ' + PRIORITY_BADGE[task.priority] + ' capitalize">' + esc(task.priority) + "</span>";
  html += '<span class="due-label due-' + due.tone + '">' + esc(due.text) + "</span>";
  if (opts.deletable) {
    html +=
      '<button type="button" class="row-delete" data-action="delete-task" data-id="' + task.id +
      '" aria-label="Delete &quot;' + esc(task.title) + '&quot;">×</button>';
  }
  html += "</li>";
  return html;
}

function noteMsgHtml(message, tone) {
  if (!message) return "";
  return '<p class="note-msg ' + (tone === "ok" ? "note-ok" : "note-error") + '">' + esc(message) + "</p>";
}

function passwordFieldHtml(opts) {
  // opts: id, value, placeholder, autoComplete, showStrength, visible (bool)
  var type = opts.visible ? "text" : "password";
  var eyePath = opts.visible
    ? '<path d="M3 3l18 18" /><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c7 0 10 7 10 7a17.6 17.6 0 0 1-3.2 3.9M6.6 6.6A16.9 16.9 0 0 0 2 12s3 7 10 7a9.9 9.9 0 0 0 4.4-1.3" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />'
    : '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />';
  var html =
    '<div class="pw-wrap"><input type="' + type + '" id="' + opts.id + '" class="glass-input" value="' + esc(opts.value || "") + '"' +
    ' placeholder="' + esc(opts.placeholder || "Password") + '" autocomplete="' + (opts.autoComplete || "current-password") + '"' +
    ' aria-label="' + esc(opts.ariaLabel || opts.placeholder || "Password") + '" />' +
    '<button type="button" class="pw-eye" data-action="toggle-pw" data-target="' + opts.id + '" aria-label="' +
    (opts.visible ? "Hide password" : "Show password") + '" title="' + (opts.visible ? "Hide password" : "Show password") + '">' +
    '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    eyePath + "</svg></button></div>";
  if (opts.showStrength) {
    var s = passwordStrength(opts.value);
    html += '<div class="strength" aria-live="polite"><div class="strength-bars">';
    for (var i = 1; i <= 3; i++) {
      html += '<span style="' + (s.score >= i ? "background:" + STRENGTH_COLORS[s.score] : "") + '"></span>';
    }
    html += '</div><p data-strength-label>';
    if (opts.value) {
      html += "Password strength: " +
        '<span style="color:' + STRENGTH_COLORS[s.score] + '">' + s.label + "</span>";
      if (s.score < 3) {
        html += ' <span class="text-faint">— longer, with capitals, numbers or symbols, is stronger.</span>';
      }
    }
    html += "</p></div>";
  }
  return html;
}

/** Group a base32 secret into readable chunks of 4. */
function formatSecret(secret) {
  return String(secret).replace(/(.{4})/g, "$1 ").trim();
}

/* ------------------------------------------------- 6. Welcome gate ------ */

var ICON_ENVELOPE =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>';
var ICON_INFO =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 8h.01" /></svg>';
var ICON_WARNING =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 2.5 20h19L12 4Z" /><path d="M12 10v4" /><path d="M12 17h.01" /></svg>';
var ICON_GITHUB =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>';

function alertPanelHtml(tone, icon, title, bodyHtml) {
  return (
    '<div class="glass-panel alert-panel alert-' + tone + '" role="alert">' +
    '<span class="alert-icon" aria-hidden="true">' + icon + "</span>" +
    '<div class="alert-body"><h3>' + esc(title) + "</h3>" + bodyHtml + "</div></div>"
  );
}

function verificationAlertHtml(email) {
  var w = ui.w;
  var resendLabel =
    w.resendState === "sending"
      ? "Sending…"
      : w.resendCooldown > 0
        ? "Resend available in " + w.resendCooldown + "s"
        : "Resend verification email";
  var body =
    "<p>Supabase sent a confirmation email to <span class=\"font-medium text-primary\">" + esc(email) + "</span>. " +
    "Your account isn't active until you confirm it:</p>" +
    "<ol><li>Open the email from Supabase.</li><li>Click the confirmation link.</li><li>Come back here and sign in.</li></ol>" +
    '<div class="row-wrap mt-3">' +
    '<button type="button" class="btn-ghost btn-small" data-action="resend-verification"' +
    (w.resendState === "sending" || w.resendCooldown > 0 ? " disabled" : "") + ">" + resendLabel + "</button>" +
    (w.resendMessage
      ? '<span class="text-xs" style="color:' + (w.resendState === "failed" ? "var(--overdue-text)" : "var(--done-text)") + '">' + esc(w.resendMessage) + "</span>"
      : "") +
    "</div>";
  return alertPanelHtml("amber", ICON_ENVELOPE, "Verification email sent", body);
}

function renderWelcome() {
  var root = document.getElementById("welcome-root");
  var w = ui.w;
  var mfaPending = auth.mfaPending && !!auth.user;

  function cardShell(kind, inner) {
    return (
      '<section class="glass-panel welcome-card' + (w.openCard === kind ? " open" : "") + '">' + inner + "</section>"
    );
  }
  function createForm(kind) {
    var isOrg = kind === "organization";
    var prefix = isOrg ? "org" : "reg";
    var html = '<form class="form-stack mt-5" data-form="' + (isOrg ? "create-org" : "create-regular") + '">';
    html +=
      '<div><label class="label" for="' + prefix + '-name">Your name</label>' +
      '<input id="' + prefix + '-name" class="glass-input field-input" data-wfield="name" value="' + esc(w.name) + '" placeholder="e.g. Dawud Ehtasham" autocomplete="name" /></div>';
    if (isOrg) {
      html +=
        '<div><label class="label" for="org-orgname">Organization name</label>' +
        '<input id="org-orgname" class="glass-input field-input" data-wfield="orgName" value="' + esc(w.orgName) + '" placeholder="e.g. Al-Islam MD" autocomplete="organization" /></div>';
    }
    html +=
      '<div><label class="label" for="' + prefix + '-email">' + (isOrg ? "Work email" : "Email") + "</label>" +
      '<input id="' + prefix + '-email" type="email" class="glass-input field-input" data-wfield="email" value="' + esc(w.email) + '" placeholder="' + (isOrg ? "you@company.com" : "you@example.com") + '" autocomplete="email" /></div>';
    html +=
      '<div><label class="label" for="' + prefix + '-password">Password</label>' +
      passwordFieldHtml({
        id: prefix + "-password", value: w.password, placeholder: "Create a password",
        autoComplete: "new-password", showStrength: true, visible: !!w["pwVisible-" + prefix],
        ariaLabel: "Create a password",
      }) + "</div>";
    html += noteMsgHtml(w.createError);
    html +=
      '<button type="submit" class="btn-silver" style="padding:8px 16px;font-size:14px"' + (w.creating ? " disabled" : "") + ">" +
      (w.creating ? "Creating…" : isOrg ? "Create organization — start empty" : "Create account — start empty") + "</button>";
    html += "</form>";
    return html;
  }

  var demoCard = cardShell(
    "demo",
    "<h2>Try the Demo</h2>" +
      '<p class="card-desc">A guided tutorial workspace with sample data so you can see how VELORA works. No sign-up.</p>' +
      (w.openCard !== "demo"
        ? '<button type="button" class="btn-silver mt-5" style="padding:8px 16px;font-size:14px" data-action="toggle-card" data-card="demo">Enter Demo</button>'
        : '<div class="mt-5"><p class="text-sm text-secondary" style="line-height:1.6">The demo is pre-filled with example tasks, projects, goals and habits, plus a short tour on the Dashboard. Nothing in the demo touches real accounts.</p>' +
          '<button type="button" class="btn-silver mt-4" style="padding:8px 16px;font-size:14px" data-action="enter-demo">Start the tutorial workspace</button></div>')
  );

  var regularCard = cardShell(
    "regular",
    "<h2>Regular</h2>" +
      '<p class="card-desc">Your personal productivity workspace — tasks, projects, goals, habits and focus, all yours.</p>' +
      (w.openCard !== "regular"
        ? '<button type="button" class="btn-silver mt-5" style="padding:8px 16px;font-size:14px" data-action="toggle-card" data-card="regular">Create free account</button>'
        : createForm("regular"))
  );

  var orgCard = cardShell(
    "organization",
    "<h2>Organization</h2>" +
      '<p class="card-desc">For businesses and teams — everything in Regular, plus team features and business tools.</p>' +
      (w.openCard !== "organization"
        ? '<button type="button" class="btn-silver mt-5" style="padding:8px 16px;font-size:14px" data-action="toggle-card" data-card="organization">Create organization</button>'
        : createForm("organization"))
  );

  /* ---- sign-in panel ---- */
  var signinHtml = "";
  if (!mfaPending && w.oauthBounce !== null) {
    signinHtml +=
      '<div class="mt-4">' +
      alertPanelHtml(
        "error",
        ICON_WARNING,
        "GitHub sign-in didn't finish",
        "<p>You can try again, or sign in with your email instead.</p>" +
          (w.oauthBounce ? '<p class="mt-1 text-xs text-faint">' + esc(w.oauthBounce) + "</p>" : "")
      ) +
      "</div>";
  }

  if (!mfaPending) {
    signinHtml +=
      '<form class="form-stack mt-4" data-form="sign-in">' +
      '<div><label class="label" for="signin-email">Email</label>' +
      '<input id="signin-email" type="email" class="glass-input field-input" data-wfield="signInEmail" value="' + esc(w.signInEmail) + '" placeholder="you@example.com" autocomplete="email" /></div>' +
      '<div><label class="label" for="signin-password">Password</label>' +
      passwordFieldHtml({
        id: "signin-password", value: w.signInPassword, placeholder: "Your password",
        autoComplete: "current-password", visible: !!w["pwVisible-signin"], ariaLabel: "Your password",
      }) + "</div>" +
      noteMsgHtml(w.signInError) +
      '<button type="submit" class="btn-ghost" style="padding:8px 16px;font-size:14px"' + (w.signingIn ? " disabled" : "") + ">" +
      (w.signingIn ? "Signing in…" : "Sign in") + "</button></form>" +
      '<div class="divider"><span>or continue with</span></div>' +
      (w.oauthNotice
        ? '<div class="mt-4">' + alertPanelHtml("info", ICON_INFO, "Taking you to GitHub", "<p>" + esc(w.oauthNotice) + "</p>") + "</div>"
        : "") +
      '<div class="mt-4"><button type="button" class="btn-ghost" style="width:100%;padding:8px 12px;font-size:14px;display:flex;align-items:center;justify-content:center;gap:8px" data-action="oauth-github"' +
      (w.oauthBusy ? " disabled" : "") + ">" + ICON_GITHUB + (w.oauthBusy ? "Opening…" : "Continue with GitHub") + "</button></div>" +
      '<div class="mt-3">' + noteMsgHtml(w.oauthError) + "</div>";
  } else {
    signinHtml +=
      '<form class="form-stack mt-4" data-form="mfa-verify">' +
      '<p class="text-sm text-secondary" style="line-height:1.6"><span class="font-medium text-primary">2-Step Verification.</span> Enter the 6-digit code from your authenticator app.</p>' +
      '<div><label class="label" for="signin-code">Authentication code</label>' +
      '<input id="signin-code" class="glass-input field-input code-input" data-wfield="totpCode" value="' + esc(w.totpCode) + '" placeholder="123456" inputmode="numeric" autocomplete="one-time-code" /></div>' +
      noteMsgHtml(w.totpError) +
      '<div class="row gap-2">' +
      '<button type="submit" class="btn-silver grow" style="padding:8px 16px;font-size:14px"' + (w.verifying ? " disabled" : "") + ">" +
      (w.verifying ? "Verifying…" : "Verify & sign in") + "</button>" +
      '<button type="button" class="btn-ghost" style="padding:8px 16px;font-size:14px" data-action="mfa-back">Back</button>' +
      "</div></form>";
  }

  root.innerHTML =
    '<div class="welcome-wrap">' +
    '<div class="welcome-brand"><img src="logo-mark.svg" alt="VELORA logo" width="84" height="84" />' +
    '<h1 class="silver-text">VELORA</h1>' +
    "<p>The All-in-One Super Platform. Choose how you want to start — your real workspace is yours alone, and it starts empty.</p></div>" +
    '<div class="welcome-cards">' + demoCard + regularCard + orgCard + "</div>" +
    (w.verifyEmail
      ? '<div class="welcome-alert-slot">' + verificationAlertHtml(w.verifyEmail) + "</div>"
      : "") +
    '<section class="glass-panel welcome-signin"><h2 class="text-base font-semibold">Already have an account? Sign in</h2>' +
    signinHtml +
    "</section>" +
    '<p class="welcome-foot">Accounts are secured by Supabase — your data is stored online and syncs across your devices. Real accounts always start with an empty workspace — sample data lives only in the Demo.</p>' +
    "</div>";
}

/* ------------------------------------------------- 7. module views ------ */

function greetingFor(date) {
  var hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function demoTourHtml(state) {
  var session = getSession();
  if (!session || session.kind !== "demo") return "";
  var seed = getDemoSeedIds();
  var today = todayKey();
  var steps = [
    {
      label: "Add a new task",
      hint: "Use quick-add on the Tasks page — or the button in Today's Tasks.",
      done: state.tasks.some(function (t) { return !seed.taskIds.has(t.id); }),
    },
    {
      label: "Complete a task",
      hint: "Tick any task's checkbox when it's done.",
      done: state.tasks.some(function (t) {
        return t.completed && (seed.incompleteTaskIds.has(t.id) || !seed.taskIds.has(t.id));
      }),
    },
    {
      label: "Check off a habit for today",
      hint: "Use the Habits Today card below.",
      done: state.checkIns.some(function (c) { return c.date === today && c.done && !seed.checkInIds.has(c.id); }),
    },
    {
      label: "Log a focus session",
      hint: "Focus Mode is coming soon — log a sample session right here.",
      done: state.focusSessions.some(function (s) { return !seed.focusSessionIds.has(s.id); }),
      action: true,
    },
  ];
  var doneCount = steps.filter(function (s) { return s.done; }).length;
  var allDone = doneCount === steps.length;

  var body = '<ul class="col gap-3">';
  steps.forEach(function (step) {
    body +=
      '<li class="tour-step"><span class="tour-check' + (step.done ? " done" : "") + '" aria-hidden="true">' + (step.done ? "✓" : "") + "</span>" +
      '<div class="grow"><p class="text-sm font-medium ' + (step.done ? "text-secondary strike" : "text-primary") + '">' + esc(step.label) + "</p>" +
      (!step.done ? '<p class="text-xs text-secondary">' + esc(step.hint) + "</p>" : "") +
      "</div>" +
      (!step.done && step.action
        ? '<button type="button" class="btn-ghost btn-small" style="flex:none" data-action="tour-log-focus">Log a 25-min session</button>'
        : "") +
      "</li>";
  });
  body += "</ul>";
  if (allDone) {
    body +=
      '<p class="tour-done-banner">Tour complete — create your free account to start for real. Your own workspace begins completely empty, ready for your real work.</p>';
  }
  return glassCard(
    {
      title: "Demo tour",
      subtitle: allDone ? "Tour complete" : doneCount + " of " + steps.length + " steps — try each feature once",
      strong: true,
    },
    body
  );
}

function weekStripHtml(state) {
  var now = new Date();
  var monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  var counts = new Map();
  state.tasks.forEach(function (task) {
    if (!task.completed && task.dueDate) counts.set(task.dueDate, (counts.get(task.dueDate) || 0) + 1);
  });
  var today = dateKey(now);
  var html = '<div class="week-strip">';
  for (var i = 0; i < 7; i++) {
    var d = new Date(monday);
    d.setDate(monday.getDate() + i);
    var key = dateKey(d);
    var count = counts.get(key) || 0;
    html +=
      '<div class="week-day' + (key === today ? " is-today" : "") + '">' +
      '<span class="wd-name">' + d.toLocaleDateString("en-US", { weekday: "narrow" }) + "</span>" +
      '<span class="wd-num">' + d.getDate() + "</span>" +
      '<span class="wd-dot' + (count > 0 ? " has" : "") + '" title="' + (count > 0 ? count + " task" + (count === 1 ? "" : "s") + " due" : "Nothing due") + '"></span></div>';
  }
  html += "</div>";
  return html;
}

function viewDashboard(state) {
  var byId = projectByIdMap(state);
  var todayTasksAll = getTodayTasks(state);
  var todayTasks = todayTasksAll.slice(0, 5);
  var activeProjects = getActiveProjects(state);
  var today = todayKey();
  var dateLine = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  var html = '<div class="view-stack">';
  html +=
    '<div class="px-1"><h2 class="greet-title">' + greetingFor(new Date()) + "</h2>" +
    '<p class="mt-1 text-secondary">' + esc(dateLine) + " — here is your day at a glance.</p></div>";

  html += demoTourHtml(state);

  html += '<div class="dash-grid">';

  /* Today's tasks */
  var todayBody =
    todayTasks.length === 0
      ? '<p class="empty-note">All clear — nothing due today. Enjoy the calm, or plan ahead in Tasks.</p>'
      : '<ul class="task-list">' +
        todayTasks.map(function (t) { return taskRowHtml(t, t.projectId ? byId.get(t.projectId) : null, {}); }).join("") +
        "</ul>";
  todayBody += '<a href="#/tasks" class="btn-ghost mt-4" style="padding:8px 16px;font-size:14px">Open Tasks</a>';
  html += glassCard(
    {
      title: "Today's Tasks",
      subtitle: todayTasksAll.length > 0
        ? todayTasksAll.length + " need" + (todayTasksAll.length === 1 ? "s" : "") + " attention today (incl. overdue)"
        : "Nothing due today",
      className: "span-2",
    },
    todayBody
  );

  /* Start Focus */
  html += glassCard(
    { title: "Start Focus", subtitle: "Deep work, one session at a time", strong: true },
    '<div class="col gap-3" style="min-height:96px;justify-content:center;align-items:flex-start">' +
      '<p class="text-sm text-secondary">Pick a task, start the timer, and focus without distractions.</p>' +
      '<a href="#/focus" class="btn-silver" style="padding:8px 16px;font-size:14px">Start a focus session</a></div>'
  );

  /* Active projects */
  var projectsBody;
  if (activeProjects.length === 0) {
    projectsBody = '<p class="empty-note">No projects yet. Projects group your tasks and track their progress.</p>';
  } else {
    projectsBody = '<ul class="col gap-4">' + activeProjects.map(function (project) {
      var progress = projectProgress(state, project.id);
      return (
        "<li><div class=\"row\" style=\"margin-bottom:6px;justify-content:space-between\">" +
        '<span class="row gap-2 grow"><span style="height:10px;width:10px;flex:none;border-radius:999px;background:' + esc(project.color) + '"></span>' +
        '<span class="truncate text-sm font-medium">' + esc(project.name) + "</span></span>" +
        '<span class="text-xs text-secondary" style="flex:none">' + progress.done + "/" + progress.total + " tasks · " + progress.percent + "%</span></div>" +
        progressBar(progress.percent) +
        "</li>"
      );
    }).join("") + "</ul>";
  }
  projectsBody += '<a href="#/projects" class="btn-ghost mt-4" style="padding:8px 16px;font-size:14px">Open Projects</a>';
  html += glassCard({ title: "Active Projects", subtitle: "Progress across your projects", className: "span-2" }, projectsBody);

  /* This week */
  html += glassCard(
    { title: "This Week", subtitle: "Open tasks by due date" },
    weekStripHtml(state) + '<a href="#/calendar" class="btn-ghost mt-4" style="padding:8px 16px;font-size:14px">Open Calendar</a>'
  );

  /* Goals */
  var goalsBody;
  if (state.goals.length === 0) {
    goalsBody = '<p class="empty-note">No goals yet. Break a big goal into milestones and track it here.</p>';
  } else {
    goalsBody = '<ul class="col gap-4">' + state.goals.slice(0, 3).map(function (goal) {
      var progress = goalProgress(goal);
      return (
        '<li class="row gap-4">' + progressRing(progress.percent, 58, 6) +
        '<div class="grow"><p class="truncate text-sm font-medium">' + esc(goal.title) + "</p>" +
        '<p class="text-xs text-secondary">' + progress.done + " of " + progress.total + " milestones</p></div></li>"
      );
    }).join("") + "</ul>";
  }
  goalsBody += '<a href="#/goals" class="btn-ghost mt-4" style="padding:8px 16px;font-size:14px">Open Goals</a>';
  html += glassCard({ title: "Goals", subtitle: "Long-term goals and milestones" }, goalsBody);

  /* Habits today */
  var habitsBody;
  if (state.habits.length === 0) {
    habitsBody = '<p class="empty-note">No habits yet. Add a habit and check it off here each day.</p>';
  } else {
    habitsBody = '<ul class="col gap-2">' + state.habits.map(function (habit) {
      var done = isHabitDoneOn(state, habit.id, today);
      var streak = habitStreak(state, habit.id);
      return (
        '<li class="habit-row"><input type="checkbox" class="velora-check" data-action-change="toggle-checkin" data-id="' + habit.id + '"' +
        (done ? " checked" : "") + ' aria-label="Mark &quot;' + esc(habit.name) + '&quot; done today" />' +
        '<span class="grow' + (done ? " text-secondary strike" : "") + '">' + esc(habit.name) + "</span>" +
        '<span class="text-xs text-secondary">' + (streak > 0 ? streak + "-day streak" : "No streak yet") + "</span></li>"
      );
    }).join("") + "</ul>";
  }
  habitsBody += '<a href="#/habits" class="btn-ghost mt-4" style="padding:8px 16px;font-size:14px">Open Habits</a>';
  html += glassCard({ title: "Habits Today", subtitle: "Daily check-ins and streaks", className: "span-2" }, habitsBody);

  /* Recent notes */
  var recentNotes = state.notes.slice().sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; }).slice(0, 3);
  var notesBody;
  if (recentNotes.length === 0) {
    notesBody = '<p class="empty-note">No notes yet. Jot down a thought and it will show up here.</p>';
  } else {
    notesBody = '<ul class="col gap-2">' + recentNotes.map(function (note) {
      var snippet = "";
      note.body.split("\n").some(function (line) {
        if (line.trim()) { snippet = line.trim(); return true; }
        return false;
      });
      return (
        '<li><a href="#/notes" class="note-mini"><span class="row gap-2"><span class="grow truncate text-sm font-medium">' +
        esc(note.title || "Untitled") + "</span>" +
        (note.pinned ? '<span class="badge badge-pinned">Pinned</span>' : "") + "</span>" +
        (snippet ? '<span class="mt-1 truncate text-xs text-secondary" style="display:block">' + esc(snippet) + "</span>" : "") +
        "</a></li>"
      );
    }).join("") + "</ul>";
  }
  notesBody += '<a href="#/notes" class="btn-ghost mt-4" style="padding:8px 16px;font-size:14px">Open Notes</a>';
  html += glassCard({ title: "Recent Notes", subtitle: "Your latest writing" }, notesBody);

  html += "</div></div>";
  return html;
}

/* ---- Tasks view ---- */

function groupTasks(tasks) {
  var today = todayKey();
  var groups = { today: [], upcoming: [], nodate: [], completed: [] };
  tasks.forEach(function (task) {
    if (task.completed) groups.completed.push(task);
    else if (task.dueDate === null) groups.nodate.push(task);
    else if (task.dueDate <= today) groups.today.push(task);
    else groups.upcoming.push(task);
  });
  groups.today.sort(byPriorityThenDate);
  groups.upcoming.sort(byPriorityThenDate);
  groups.nodate.sort(byPriorityThenDate);
  groups.completed.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
  return [
    { key: "today", title: "Today", subtitle: "Due today or overdue", tasks: groups.today },
    { key: "upcoming", title: "Upcoming", subtitle: "Due in the future", tasks: groups.upcoming },
    { key: "nodate", title: "No date", subtitle: "Someday / whenever", tasks: groups.nodate },
    { key: "completed", title: "Completed", subtitle: "Done — nice work", tasks: groups.completed },
  ].filter(function (g) { return g.tasks.length > 0; });
}

function priorityOptions(selected) {
  return ["low", "medium", "high"].map(function (p) {
    return '<option value="' + p + '"' + (p === selected ? " selected" : "") + ">" + p.charAt(0).toUpperCase() + p.slice(1) + "</option>";
  }).join("");
}

function viewTasks(state) {
  var byId = projectByIdMap(state);
  var filter = ui.taskFilter;
  var visibleTasks =
    filter === "all" ? state.tasks
    : filter === "none" ? state.tasks.filter(function (t) { return t.projectId === null; })
    : state.tasks.filter(function (t) { return t.projectId === filter; });
  var groups = groupTasks(visibleTasks);
  var openCount = state.tasks.filter(function (t) { return !t.completed; }).length;

  var projectOptions =
    '<option value="">No project</option>' +
    state.projects.filter(function (p) { return !p.archived; }).map(function (p) {
      return '<option value="' + p.id + '">' + esc(p.name) + "</option>";
    }).join("");
  var filterOptions =
    '<option value="all"' + (filter === "all" ? " selected" : "") + ">All projects</option>" +
    '<option value="none"' + (filter === "none" ? " selected" : "") + ">No project</option>" +
    state.projects.map(function (p) {
      return '<option value="' + p.id + '"' + (filter === p.id ? " selected" : "") + ">" + esc(p.name) + "</option>";
    }).join("");

  var html = '<div class="view-stack">';
  html += glassCard(
    { title: "Quick add", subtitle: "Capture a task and keep moving", strong: true },
    '<form data-form="task-add"><div class="form-row"><input type="text" id="task-title" class="glass-input grow" style="padding:10px 12px;font-size:14px" placeholder="What needs doing?" aria-label="Task title" />' +
      '<button type="submit" class="btn-silver" style="padding:10px 20px;font-size:14px">Add task</button></div>' +
      '<div class="inline-fields mt-3">' +
      '<label>Priority <select id="task-priority" class="glass-input capitalize" style="padding:6px 8px;font-size:14px" aria-label="Priority">' + priorityOptions("medium") + "</select></label>" +
      '<label>Due <input type="date" id="task-due" class="glass-input" style="padding:6px 8px;font-size:14px" aria-label="Due date" /></label>' +
      '<label>Project <select id="task-project" class="glass-input" style="padding:6px 8px;font-size:14px;max-width:220px" aria-label="Project">' + projectOptions + "</select></label>" +
      "</div></form>"
  );

  html +=
    '<div class="filter-bar"><p>' + openCount + " open · " + (state.tasks.length - openCount) + " completed</p>" +
    '<label>Show <select id="task-filter" class="glass-input" style="padding:6px 8px;font-size:14px;max-width:240px" aria-label="Filter by project">' +
    filterOptions + "</select></label></div>";

  if (groups.length === 0) {
    html += glassCard({}, '<div class="empty-box"><p>No tasks here yet. Add your first one above.</p></div>');
  }
  groups.forEach(function (group) {
    html += glassCard(
      { title: group.title, subtitle: group.subtitle + " · " + group.tasks.length },
      '<ul class="task-list">' +
        group.tasks.map(function (t) { return taskRowHtml(t, t.projectId ? byId.get(t.projectId) : null, { deletable: true }); }).join("") +
        "</ul>"
    );
  });

  html += "</div>";
  return html;
}

/* ---- Notes view ---- */

function sortNotes(notes) {
  return notes.slice().sort(function (a, b) {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return a.updatedAt < b.updatedAt ? 1 : -1;
  });
}

function noteDateLabel(iso) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function noteDateTimeLabel(iso) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function notePreview(note) {
  return note.body.split("\n").slice(0, 3).join("\n").trim();
}

function viewNotes(state) {
  var editing = ui.editingNoteId ? state.notes.find(function (n) { return n.id === ui.editingNoteId; }) : null;
  if (editing) return noteEditorHtml(editing);

  var q = ui.notesQuery.trim().toLowerCase();
  var sorted = sortNotes(state.notes);
  var visible = q
    ? sorted.filter(function (n) { return n.title.toLowerCase().indexOf(q) !== -1 || n.body.toLowerCase().indexOf(q) !== -1; })
    : sorted;
  var pinnedCount = state.notes.filter(function (n) { return n.pinned; }).length;

  var html = '<div class="view-stack">';
  html +=
    '<div class="filter-bar"><p>' + state.notes.length + " note" + (state.notes.length === 1 ? "" : "s") +
    (pinnedCount > 0 ? " · " + pinnedCount + " pinned" : "") + "</p>" +
    '<div class="row gap-3"><input type="search" id="notes-search" class="glass-input" style="width:208px;padding:8px 12px;font-size:14px" placeholder="Search notes…" aria-label="Search notes" value="' + esc(ui.notesQuery) + '" />' +
    '<button type="button" class="btn-silver" style="padding:8px 16px;font-size:14px" data-action="note-new">New note</button></div></div>';

  if (state.notes.length === 0) {
    html += glassCard({}, '<div class="empty-box" style="min-height:140px"><p>No notes yet — write your first one.</p><button type="button" class="btn-ghost" style="padding:8px 16px;font-size:14px" data-action="note-new">Write a note</button></div>');
  } else if (visible.length === 0) {
    html += glassCard({}, '<div class="empty-box"><p>No notes match “' + esc(ui.notesQuery.trim()) + '”.</p></div>');
  } else {
    html += '<div class="cards-grid">';
    visible.forEach(function (note) {
      var preview = notePreview(note);
      html +=
        '<article class="glass-panel note-card">' +
        '<button type="button" class="note-open" data-action="note-open" data-id="' + note.id + '" aria-label="Open note &quot;' + esc(note.title || "Untitled") + '&quot;">' +
        '<span class="row" style="justify-content:space-between;margin-bottom:6px"><span class="truncate text-sm font-semibold">' + esc(note.title || "Untitled") + "</span>" +
        (note.pinned ? '<span class="badge badge-pinned">Pinned</span>' : "") + "</span>" +
        (preview
          ? '<span class="note-preview">' + esc(preview) + "</span>"
          : '<span class="text-sm text-faint">No text yet — click to write.</span>') +
        "</button>" +
        '<div class="note-card-foot"><span class="text-xs text-faint">' + noteDateLabel(note.updatedAt) + "</span>" +
        '<span class="row gap-2"><button type="button" class="btn-danger-ghost btn-small" data-action="note-pin" data-id="' + note.id + '" aria-label="' + (note.pinned ? "Unpin note" : "Pin note") + '">' + (note.pinned ? "Unpin" : "Pin") + "</button>" +
        confirmDeleteHtml("note:" + note.id, { label: "Delete", prompt: "Delete note?", action: "note-delete", dataAttrs: 'data-id="' + note.id + '"' }) +
        "</span></div></article>";
    });
    html += "</div>";
  }
  html += "</div>";
  return html;
}

function noteEditorHtml(note) {
  var draft = ui.noteDraft && ui.noteDraft.id === note.id ? ui.noteDraft : { id: note.id, title: note.title, body: note.body };
  ui.noteDraft = draft;
  return (
    '<div class="view-stack">' +
    '<div class="filter-bar"><button type="button" class="btn-ghost" style="padding:8px 16px;font-size:14px" data-action="note-back">← Back to notes</button>' +
    '<div class="row gap-3"><span class="text-xs text-faint" id="note-updated">Updated ' + esc(noteDateTimeLabel(note.updatedAt)) + "</span>" +
    '<button type="button" class="btn-ghost btn-small" data-action="note-pin" data-id="' + note.id + '">' + (note.pinned ? "Pinned" : "Pin note") + "</button>" +
    (note.pinned ? '<span class="badge badge-pinned">Pinned</span>' : "") +
    "</div></div>" +
    glassCard(
      { strong: true },
      '<input type="text" id="note-title" class="glass-input" style="width:100%;padding:10px 12px;font-size:18px;font-weight:600" placeholder="Note title" aria-label="Note title" value="' + esc(draft.title) + '" />' +
        '<textarea id="note-body" class="glass-input" style="width:100%;margin-top:12px;padding:12px;font-size:14px;line-height:1.6;resize:vertical" rows="16" placeholder="Start writing…" aria-label="Note body">' + esc(draft.body) + "</textarea>" +
        '<p class="mt-3 text-xs text-faint">Saves automatically as you type.</p>'
    ) +
    "</div>"
  );
}

/* ---- Projects view ---- */

function viewProjects(state) {
  var selected = ui.projectId ? state.projects.find(function (p) { return p.id === ui.projectId; }) : null;
  if (selected) return projectDetailHtml(state, selected);
  return projectGridHtml(state);
}

function projectGridHtml(state) {
  var visible = state.projects.filter(function (p) { return ui.showArchived || !p.archived; });
  var archivedCount = state.projects.filter(function (p) { return p.archived; }).length;

  var swatches = PROJECT_COLORS.map(function (c) {
    return (
      '<button type="button" class="swatch' + (ui.projectColor === c ? " selected" : "") + '" style="background:' + c + '"' +
      ' data-action="project-color" data-color="' + c + '" aria-label="Use color ' + c + '" aria-pressed="' + (ui.projectColor === c) + '"></button>'
    );
  }).join("");

  var html = '<div class="view-stack">';
  html += glassCard(
    { title: "New project", subtitle: "Group related tasks and track progress", strong: true },
    '<form data-form="project-create"><div class="form-row"><input type="text" id="project-name" class="glass-input grow" style="padding:10px 12px;font-size:14px" placeholder="Project name" aria-label="Project name" />' +
      '<button type="submit" class="btn-silver" style="padding:10px 20px;font-size:14px">Create project</button></div>' +
      '<input type="text" id="project-desc" class="glass-input" style="width:100%;margin-top:12px;padding:10px 12px;font-size:14px" placeholder="Description (optional)" aria-label="Project description" />' +
      '<div class="color-swatches mt-3"><span class="text-sm text-secondary">Color</span>' + swatches + "</div></form>"
  );

  html +=
    '<div class="filter-bar"><p>' + visible.length + " project" + (visible.length === 1 ? "" : "s") +
    (archivedCount > 0 && !ui.showArchived ? " · " + archivedCount + " archived hidden" : "") + "</p>" +
    (archivedCount > 0
      ? '<label><input type="checkbox" class="velora-check" id="show-archived"' + (ui.showArchived ? " checked" : "") + " /> Show archived</label>"
      : "") +
    "</div>";

  if (visible.length === 0) {
    html += glassCard({}, '<div class="empty-box"><p>No projects yet — create your first one above and start grouping tasks.</p></div>');
  } else {
    html += '<div class="cards-grid">';
    visible.forEach(function (project) {
      var progress = projectProgress(state, project.id);
      var open = state.tasks.filter(function (t) { return t.projectId === project.id && !t.completed; }).length;
      html +=
        '<section class="glass-panel card"' + (project.archived ? ' style="opacity:.6"' : "") + ">" +
        '<button type="button" data-action="project-open" data-id="' + project.id + '" style="display:block;width:100%;text-align:left;background:none;border:none;padding:0;color:inherit" aria-label="Open project &quot;' + esc(project.name) + '&quot;">' +
        '<div class="project-card-head"><span class="project-dot" style="height:12px;width:12px;background:' + esc(project.color) + '"></span>' +
        '<h3 class="grow truncate text-base font-semibold">' + esc(project.name) + "</h3>" +
        (project.archived ? '<span class="badge badge-plain">Archived</span>' : "") + "</div>" +
        '<p class="mt-2 text-sm text-secondary clamp-2" style="min-height:2.5rem">' + esc(project.description || "No description.") + "</p>" +
        '<div class="mt-3">' + progressBar(progress.percent, project.color) + "</div>" +
        '<p class="mt-2 text-xs text-secondary">' + progress.done + " of " + progress.total + " tasks done · " + open + " open</p>" +
        "</button>" +
        '<div class="card-actions"><button type="button" class="btn-ghost btn-small" data-action="project-archive" data-id="' + project.id + '">' +
        (project.archived ? "Unarchive" : "Archive") + "</button>" +
        confirmDeleteHtml("project:" + project.id, { prompt: "Delete project?", action: "project-delete", dataAttrs: 'data-id="' + project.id + '"' }) +
        "</div></section>";
    });
    html += "</div>";
  }
  html += "</div>";
  return html;
}

function projectDetailHtml(state, project) {
  var tasks = state.tasks.filter(function (t) { return t.projectId === project.id; }).sort(byPriorityThenDate);
  var open = tasks.filter(function (t) { return !t.completed; });
  var done = tasks.filter(function (t) { return t.completed; });
  var progress = projectProgress(state, project.id);

  var html = '<div class="view-stack">';
  html += '<div><button type="button" class="btn-ghost" style="padding:6px 12px;font-size:14px" data-action="project-back">← All projects</button></div>';

  html += glassCard(
    { strong: true },
    '<div class="row gap-3"><span class="project-dot" style="height:16px;width:16px;background:' + esc(project.color) + '"></span>' +
      '<h2 class="grow truncate" style="font-size:20px;font-weight:600;letter-spacing:-0.01em">' + esc(project.name) + "</h2>" +
      (project.archived ? '<span class="badge badge-plain">Archived</span>' : "") + "</div>" +
      (project.description ? '<p class="mt-2 text-sm text-secondary">' + esc(project.description) + "</p>" : "") +
      '<div class="detail-bar">' + progressBar(progress.percent, project.color) + "</div>" +
      '<p class="detail-meta">' + progress.done + " of " + progress.total + " tasks done · " + progress.percent + "% complete</p>"
  );

  html += glassCard(
    { title: "Add a task", subtitle: "New tasks land in " + project.name },
    '<form data-form="project-task-add" data-id="' + project.id + '"><div class="form-row"><input type="text" id="ptask-title" class="glass-input grow" style="padding:10px 12px;font-size:14px" placeholder="What needs doing?" aria-label="Task title" />' +
      '<button type="submit" class="btn-silver" style="padding:10px 20px;font-size:14px">Add task</button></div>' +
      '<div class="inline-fields mt-3">' +
      '<label>Priority <select id="ptask-priority" class="glass-input capitalize" style="padding:6px 8px;font-size:14px" aria-label="Priority">' + priorityOptions("medium") + "</select></label>" +
      '<label>Due <input type="date" id="ptask-due" class="glass-input" style="padding:6px 8px;font-size:14px" aria-label="Due date" /></label>' +
      "</div></form>"
  );

  if (tasks.length === 0) {
    html += glassCard({}, '<div class="empty-box"><p>No tasks in this project yet — add your first one above.</p></div>');
  } else {
    if (open.length > 0) {
      html += glassCard(
        { title: "Open", subtitle: open.length + " to go" },
        '<ul class="task-list">' + open.map(function (t) { return taskRowHtml(t, null, { deletable: true }); }).join("") + "</ul>"
      );
    }
    if (done.length > 0) {
      html += glassCard(
        { title: "Completed", subtitle: done.length + " done" },
        '<ul class="task-list">' + done.map(function (t) { return taskRowHtml(t, null, { deletable: true }); }).join("") + "</ul>"
      );
    }
  }
  html += "</div>";
  return html;
}

/* ---- Calendar view ---- */

var WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var MAX_CHIPS = 3;

function monthGridKeys(cursor) {
  var first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  var start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  var keys = [];
  var d = new Date(start);
  for (var i = 0; i < 42; i++) {
    keys.push(dateKey(d));
    d.setDate(d.getDate() + 1);
  }
  return keys;
}

function viewCalendar(state) {
  if (!ui.calCursor) {
    var now = new Date();
    ui.calCursor = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  if (!ui.calSelected) ui.calSelected = todayKey();
  var cursor = ui.calCursor;
  var selected = ui.calSelected;
  var today = todayKey();
  var days = monthGridKeys(cursor);

  var tasksByDate = new Map();
  state.tasks.forEach(function (task) {
    if (!task.dueDate) return;
    var list = tasksByDate.get(task.dueDate) || [];
    list.push(task);
    tasksByDate.set(task.dueDate, list);
  });
  tasksByDate.forEach(function (list) { list.sort(byPriorityThenDate); });

  var byId = projectByIdMap(state);
  var monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  var selectedLabel = parseKey(selected).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  var selectedTasks = tasksByDate.get(selected) || [];

  var grid = '<div class="cal-weekdays">' + WEEKDAYS.map(function (d) { return "<div>" + d + "</div>"; }).join("") + "</div>";
  grid += '<div class="cal-grid">';
  days.forEach(function (key) {
    var date = parseKey(key);
    var inMonth = date.getMonth() === cursor.getMonth();
    var dayTasks = tasksByDate.get(key) || [];
    var shown = dayTasks.slice(0, MAX_CHIPS);
    var extra = dayTasks.length - shown.length;
    grid +=
      '<div class="cal-day' + (key === selected ? " selected" : "") + (inMonth ? "" : " outside") + '" data-action="cal-select" data-date="' + key + '" role="button" aria-label="Select ' + key + '" aria-pressed="' + (key === selected) + '">' +
      '<span class="cal-daynum' + (key === today ? " today" : "") + '">' + date.getDate() + "</span>";
    shown.forEach(function (task) {
      var cls = task.completed ? " done" : task.dueDate && task.dueDate < today ? " overdue" : "";
      grid +=
        '<button type="button" class="cal-chip' + cls + '" data-action="cal-toggle-task" data-id="' + task.id + '" data-date="' + key + '" title="' +
        esc(task.title) + " — click to " + (task.completed ? "reopen" : "complete") + '">' +
        (task.completed ? "✓ " : "") + esc(task.title) + "</button>";
    });
    if (extra > 0) grid += '<span class="cal-more">+' + extra + " more</span>";
    grid += "</div>";
  });
  grid += "</div>";

  var nav =
    '<div class="row gap-2"><button type="button" class="btn-ghost btn-small" data-action="cal-prev" aria-label="Previous month">←</button>' +
    '<button type="button" class="btn-ghost btn-small" data-action="cal-today">Today</button>' +
    '<button type="button" class="btn-ghost btn-small" data-action="cal-next" aria-label="Next month">→</button></div>';

  var agenda =
    selectedTasks.length === 0
      ? '<p class="empty-note" style="text-align:center">Nothing due on this day. Pick another day, or add a task with this due date.</p>'
      : '<ul class="task-list">' +
        selectedTasks.map(function (t) { return taskRowHtml(t, t.projectId ? byId.get(t.projectId) : null, { deletable: true }); }).join("") +
        "</ul>";

  return (
    '<div class="view-stack">' +
    glassCard({ strong: true, title: monthLabel, subtitle: "Tasks by due date — click a chip to complete it", actionHtml: nav }, grid) +
    glassCard({ title: "Agenda", subtitle: selectedLabel }, agenda) +
    "</div>"
  );
}

/* ---- Goals view ---- */

function viewGoals(state) {
  var html = '<div class="view-stack">';
  html += glassCard(
    { title: "New goal", subtitle: "Break it into milestones and watch the ring fill", strong: true },
    '<form data-form="goal-create"><div class="form-row"><input type="text" id="goal-title" class="glass-input grow" style="padding:10px 12px;font-size:14px" placeholder="Goal title" aria-label="Goal title" />' +
      '<button type="submit" class="btn-silver" style="padding:10px 20px;font-size:14px">Create goal</button></div>' +
      '<div class="form-row mt-3"><input type="text" id="goal-desc" class="glass-input grow" style="padding:10px 12px;font-size:14px" placeholder="Description (optional)" aria-label="Goal description" />' +
      '<label class="row gap-2 text-sm text-secondary">Target <input type="date" id="goal-target" class="glass-input" style="padding:6px 8px;font-size:14px" aria-label="Target date" /></label></div></form>'
  );

  if (state.goals.length === 0) {
    html += glassCard({}, '<div class="empty-box"><p>No goals yet — create your first one above and break it into milestones.</p></div>');
  } else {
    html += '<div class="goals-grid">';
    state.goals.forEach(function (goal) {
      html += goalCardHtml(goal);
    });
    html += "</div>";
  }
  html += "</div>";
  return html;
}

function goalCardHtml(goal) {
  var progress = goalProgress(goal);
  var targetLabel = goal.targetDate
    ? parseKey(goal.targetDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : null;
  var expanded = !!ui.expandedGoals[goal.id];

  var body =
    '<div class="goal-head">' + progressRing(progress.percent, 64, 7) +
    '<div class="grow"><h3 class="truncate text-base font-semibold" title="' + esc(goal.title) + '">' + esc(goal.title) + "</h3>" +
    (goal.description ? '<p class="mt-1 text-sm text-secondary clamp-2">' + esc(goal.description) + "</p>" : "") +
    '<p class="mt-1 text-xs text-faint">' + progress.done + " of " + progress.total + " milestones" +
    (targetLabel ? " · Target " + targetLabel : "") + "</p></div></div>" +
    '<div class="card-actions"><button type="button" class="btn-ghost btn-small" data-action="goal-expand" data-id="' + goal.id + '" aria-expanded="' + expanded + '">' +
    (expanded ? "Hide milestones" : "Milestones (" + goal.milestones.length + ")") + "</button>" +
    confirmDeleteHtml("goal:" + goal.id, { prompt: "Delete goal?", action: "goal-delete", dataAttrs: 'data-id="' + goal.id + '"' }) +
    "</div>";

  if (expanded) {
    body += '<div class="col gap-3 mt-4">';
    if (goal.milestones.length === 0) {
      body += '<p class="text-sm text-secondary">No milestones yet — add the first step below.</p>';
    } else {
      body += '<ul class="col gap-2">' + goal.milestones.map(function (m) {
        return (
          '<li class="ms-row"><input type="checkbox" class="velora-check" data-action-change="toggle-milestone" data-goal="' + goal.id + '" data-id="' + m.id + '"' +
          (m.done ? " checked" : "") + ' aria-label="' + (m.done ? "Reopen" : "Complete") + " milestone &quot;" + esc(m.title) + '&quot;" />' +
          '<span class="grow truncate text-sm' + (m.done ? " text-secondary strike" : "") + '" title="' + esc(m.title) + '">' + esc(m.title) + "</span>" +
          '<button type="button" class="row-delete" data-action="milestone-delete" data-goal="' + goal.id + '" data-id="' + m.id + '" aria-label="Delete milestone &quot;' + esc(m.title) + '&quot;">×</button></li>'
        );
      }).join("") + "</ul>";
    }
    body +=
      '<form class="row gap-2" data-form="milestone-add" data-id="' + goal.id + '">' +
      '<input type="text" class="glass-input grow" style="padding:8px 12px;font-size:14px" placeholder="Add a milestone…" aria-label="New milestone for &quot;' + esc(goal.title) + '&quot;" data-ms-input="' + goal.id + '" />' +
      '<button type="submit" class="btn-ghost" style="padding:8px 16px;font-size:14px">Add</button></form>';
    body += "</div>";
  }
  return glassCard({}, body);
}

/* ---- Habits view ---- */

var FREQUENCY_LABELS = { daily: "Daily", weekdays: "Weekdays", custom: "Custom" };

function viewHabits(state) {
  var doneToday = state.habits.filter(function (h) { return isHabitDoneOn(state, h.id, todayKey()); }).length;

  var html = '<div class="view-stack">';
  html += glassCard(
    { title: "New habit", subtitle: "Small steps, every day", strong: true },
    '<form data-form="habit-create"><div class="form-row" style="align-items:center"><input type="text" id="habit-name" class="glass-input grow" style="padding:10px 12px;font-size:14px" placeholder="Habit name — e.g. Read for 20 minutes" aria-label="Habit name" />' +
      '<label class="row gap-2 text-sm text-secondary">Frequency <select id="habit-frequency" class="glass-input" style="padding:8px;font-size:14px" aria-label="Frequency">' +
      '<option value="daily">Daily</option><option value="weekdays">Weekdays</option></select></label>' +
      '<button type="submit" class="btn-silver" style="padding:10px 20px;font-size:14px">Add habit</button></div></form>'
  );

  html +=
    '<p class="px-1 text-sm text-secondary">' +
    (state.habits.length === 0 ? "No habits yet." : doneToday + " of " + state.habits.length + " done today") +
    "</p>";

  if (state.habits.length === 0) {
    html += glassCard({}, '<div class="empty-box"><p>No habits yet — add your first one above and check it off today.</p></div>');
  } else {
    html += '<div class="col gap-4">';
    state.habits.forEach(function (habit) {
      html += habitCardHtml(state, habit);
    });
    html += "</div>";
  }
  html += "</div>";
  return html;
}

function habitCardHtml(state, habit) {
  var today = todayKey();
  var streak = habitStreak(state, habit.id);
  var doneToday = isHabitDoneOn(state, habit.id, today);

  var days = [];
  for (var offset = -6; offset <= 0; offset++) {
    var d = new Date();
    d.setDate(d.getDate() + offset);
    days.push({ key: dateKey(d), weekday: d.toLocaleDateString("en-US", { weekday: "narrow" }), dayNum: d.getDate(), isToday: offset === 0 });
  }

  var body =
    '<div class="row-wrap"><div class="grow"><h3 class="truncate text-base font-semibold" title="' + esc(habit.name) + '">' + esc(habit.name) + "</h3>" +
    '<p class="mt-1 text-xs text-faint">' + (FREQUENCY_LABELS[habit.frequency] || habit.frequency) + " · Streak: " + streak + " day" + (streak === 1 ? "" : "s") + "</p></div>" +
    '<button type="button" class="' + (doneToday ? "btn-silver" : "btn-ghost") + '" style="padding:8px 16px;font-size:14px" data-action="habit-check-today" data-id="' + habit.id + '" aria-pressed="' + doneToday + '">' +
    (doneToday ? "✓ Done today" : "Check off today") + "</button>" +
    confirmDeleteHtml("habit:" + habit.id, { prompt: "Delete habit?", action: "habit-delete", dataAttrs: 'data-id="' + habit.id + '"' }) +
    "</div>" +
    '<div class="habit-strip">' +
    days.map(function (day) {
      var done = isHabitDoneOn(state, habit.id, day.key);
      return (
        '<button type="button" class="habit-day' + (done ? " done" : "") + (day.isToday ? " today" : "") + '" data-action="habit-toggle-day" data-id="' + habit.id + '" data-date="' + day.key + '" aria-pressed="' + done + '" aria-label="' + esc(habit.name) + " on " + day.key + ": " + (done ? "done" : "not done") + ' — click to toggle" title="' + day.key + '">' +
        '<span class="hd-name">' + day.weekday + '</span><span class="hd-num">' + day.dayNum + '</span><span class="hd-mark">' + (done ? "✓" : "·") + "</span></button>"
      );
    }).join("") +
    "</div>";
  return glassCard({}, body);
}

/* ---- Focus view ---- */
/*
 * Pomodoro-style timer. Timing is timestamp-based (an ends-at deadline,
 * not interval decrements) so it stays correct under tab throttling.
 * Timer state lives in module variables, so re-renders never reset it.
 */

var focus = {
  preset: 25,          // minutes; 0 = custom
  custom: "",
  taskId: "",
  status: "idle",      // idle | running | paused | done
  remainingMs: 25 * 60 * 1000,
  endsAt: null,
  startedAt: null,
  plannedMin: 25,
  logged: false,
  intervalId: null,
};
var FOCUS_PRESETS = [15, 25, 50];
var FOCUS_RING_SIZE = 264;
var FOCUS_RING_STROKE = 10;

function focusIsCustom() { return focus.preset === 0; }
function focusDurationMin() {
  if (!focusIsCustom()) return focus.preset;
  var n = parseInt(focus.custom, 10);
  if (isNaN(n)) n = 0;
  return Math.min(999, Math.max(0, n));
}
function focusLocked() { return focus.status === "running" || focus.status === "paused"; }

function formatClock(ms) {
  var totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  var m = Math.floor(totalSeconds / 60);
  var s = totalSeconds % 60;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

function formatMinutes(total) {
  if (total < 60) return total + "m";
  var h = Math.floor(total / 60);
  var m = total % 60;
  return m === 0 ? h + "h" : h + "h " + m + "m";
}

function focusTick() {
  if (focus.status !== "running" || focus.endsAt === null) return;
  var left = focus.endsAt - Date.now();
  if (left <= 0) {
    focus.remainingMs = 0;
    focusCompleteSession();
  } else {
    focus.remainingMs = left;
  }
  updateFocusDom();
}

function focusStartTicker() {
  focusStopTicker();
  focus.intervalId = window.setInterval(focusTick, 200);
}
function focusStopTicker() {
  if (focus.intervalId !== null) {
    window.clearInterval(focus.intervalId);
    focus.intervalId = null;
  }
}

function focusCompleteSession() {
  if (!focus.logged) {
    focus.logged = true;
    actions.addFocusSession({
      taskId: focus.taskId || null,
      minutes: focus.plannedMin,
      completed: true,
      startedAt: focus.startedAt || undefined,
    });
  }
  focus.endsAt = null;
  focus.status = "done";
  focusStopTicker();
  renderView();
}

function focusStart() {
  if (focus.status === "paused") {
    focus.endsAt = Date.now() + focus.remainingMs;
    focus.status = "running";
    focusStartTicker();
    renderView();
    return;
  }
  var durationMin = focusDurationMin();
  if (durationMin <= 0) return;
  focus.plannedMin = durationMin;
  focus.startedAt = new Date().toISOString();
  focus.logged = false;
  focus.endsAt = Date.now() + durationMin * 60 * 1000;
  focus.remainingMs = durationMin * 60 * 1000;
  focus.status = "running";
  focusStartTicker();
  renderView();
}

function focusPause() {
  if (focus.endsAt !== null) focus.remainingMs = Math.max(0, focus.endsAt - Date.now());
  focus.endsAt = null;
  focus.status = "paused";
  focusStopTicker();
  renderView();
}

function focusReset() {
  focus.endsAt = null;
  focus.logged = false;
  focus.startedAt = null;
  focus.status = "idle";
  focusStopTicker();
  focus.remainingMs = focusDurationMin() * 60 * 1000;
  renderView();
}

function focusFinishEarly() {
  var plannedMs = focus.plannedMin * 60 * 1000;
  var elapsedMin = Math.round((plannedMs - focus.remainingMs) / 60000);
  if (!focus.logged && elapsedMin >= 1) {
    focus.logged = true;
    actions.addFocusSession({
      taskId: focus.taskId || null,
      minutes: elapsedMin,
      completed: false,
      startedAt: focus.startedAt || undefined,
    });
  }
  focus.endsAt = null;
  focus.status = "done";
  focusStopTicker();
  renderView();
}

/** Update just the clock + ring while ticking (no full re-render). */
function updateFocusDom() {
  var clockEl = document.getElementById("focus-clock");
  if (!clockEl) return;
  clockEl.textContent = formatClock(focus.remainingMs);
  var plannedMs = (focus.status === "idle" ? focusDurationMin() : focus.plannedMin) * 60 * 1000;
  var fractionLeft = plannedMs > 0 ? Math.min(1, Math.max(0, focus.remainingMs / plannedMs)) : 0;
  var radius = (FOCUS_RING_SIZE - FOCUS_RING_STROKE) / 2;
  var circumference = 2 * Math.PI * radius;
  var ringEl = document.getElementById("focus-ring-progress");
  if (ringEl) ringEl.setAttribute("stroke-dashoffset", String(circumference * (1 - fractionLeft)));
  var wrap = document.getElementById("focus-ring-wrap");
  if (wrap) wrap.setAttribute("aria-label", formatClock(focus.remainingMs) + " remaining");
}

function afterRenderFocus() {
  if (focus.status === "idle") focus.remainingMs = focusDurationMin() * 60 * 1000;
  if (focus.status === "running" && focus.intervalId === null) focusStartTicker();
  updateFocusDom();
}

function viewFocus(state) {
  var durationMin = focusDurationMin();
  var locked = focusLocked();
  var plannedMs = (focus.status === "idle" ? durationMin : focus.plannedMin) * 60 * 1000;
  var fractionLeft = plannedMs > 0 ? Math.min(1, Math.max(0, focus.remainingMs / plannedMs)) : 0;
  var radius = (FOCUS_RING_SIZE - FOCUS_RING_STROKE) / 2;
  var circumference = 2 * Math.PI * radius;
  var dashOffset = circumference * (1 - fractionLeft);

  var openTasks = state.tasks.filter(function (t) { return !t.completed; });
  var taskById = new Map();
  state.tasks.forEach(function (t) { taskById.set(t.id, t); });

  var history = state.focusSessions.slice().sort(function (a, b) { return a.startedAt < b.startedAt ? 1 : -1; });
  var todaySessions = state.focusSessions.filter(function (s) { return dateKey(new Date(s.startedAt)) === todayKey(); });
  var todayTotal = todaySessions.reduce(function (sum, s) { return sum + s.minutes; }, 0);

  var statusLabel =
    focus.status === "running" ? "Focusing…"
    : focus.status === "paused" ? "Paused"
    : focus.status === "done" ? "Session logged"
    : "Ready when you are";

  var presets = FOCUS_PRESETS.map(function (min) {
    var active = !focusIsCustom() && focus.preset === min;
    return (
      '<button type="button" class="' + (active ? "btn-silver" : "btn-ghost") + '" style="padding:8px 16px;font-size:14px" data-action="focus-preset" data-min="' + min + '"' +
      (locked ? " disabled" : "") + ' aria-pressed="' + active + '">' + min + " min</button>"
    );
  }).join("");
  presets +=
    '<button type="button" class="' + (focusIsCustom() ? "btn-silver" : "btn-ghost") + '" style="padding:8px 16px;font-size:14px" data-action="focus-preset" data-min="0"' +
    (locked ? " disabled" : "") + ' aria-pressed="' + focusIsCustom() + '">Custom</button>';
  if (focusIsCustom()) {
    presets +=
      '<span class="row gap-2 text-sm text-secondary"><input type="number" id="focus-custom" class="glass-input" style="width:96px;padding:8px 12px;font-size:14px" min="1" max="999" placeholder="Minutes" aria-label="Custom minutes" value="' + esc(focus.custom) + '"' +
      (locked ? " disabled" : "") + " /> min</span>";
  }

  var taskOptions =
    '<option value="">No task — just focus</option>' +
    openTasks.map(function (t) {
      return '<option value="' + t.id + '"' + (focus.taskId === t.id ? " selected" : "") + ">" + esc(t.title) + "</option>";
    }).join("");

  var controls = "";
  if (focus.status === "running") {
    controls += '<button type="button" class="btn-silver" style="padding:10px 24px;font-size:14px" data-action="focus-pause">Pause</button>';
  } else {
    var startLabel = focus.status === "paused" ? "Resume" : focus.status === "done" ? "Start again" : "Start focus";
    controls +=
      '<button type="button" class="btn-silver" style="padding:10px 24px;font-size:14px" data-action="focus-start"' +
      (focus.status === "idle" && durationMin <= 0 ? " disabled" : "") + ">" + startLabel + "</button>";
  }
  if (focus.status === "running" || focus.status === "paused") {
    controls += '<button type="button" class="btn-ghost" style="padding:10px 20px;font-size:14px" data-action="focus-finish">Finish now</button>';
  }
  if (focus.status !== "idle") {
    controls += '<button type="button" class="btn-ghost" style="padding:10px 20px;font-size:14px" data-action="focus-reset">Reset</button>';
  }

  var timerCard =
    '<section class="glass-panel-strong card focus-card">' +
    '<div class="preset-row">' + presets + "</div>" +
    '<label class="row gap-2 mt-5 text-sm text-secondary">Focus on <select id="focus-task" class="glass-input" style="padding:8px;max-width:260px;font-size:14px" aria-label="Link a task (optional)"' +
    (locked ? " disabled" : "") + ">" + taskOptions + "</select></label>" +
    '<div class="focus-ring-wrap" id="focus-ring-wrap" role="timer" aria-label="' + formatClock(focus.remainingMs) + ' remaining" style="width:' + FOCUS_RING_SIZE + "px;height:" + FOCUS_RING_SIZE + 'px">' +
    '<svg width="' + FOCUS_RING_SIZE + '" height="' + FOCUS_RING_SIZE + '"><defs><linearGradient id="velora-focus-ring" x1="0%" y1="0%" x2="100%" y2="100%">' +
    '<stop offset="0%" stop-color="#e5e5e5" /><stop offset="100%" stop-color="#8e8e93" /></linearGradient></defs>' +
    '<circle cx="' + FOCUS_RING_SIZE / 2 + '" cy="' + FOCUS_RING_SIZE / 2 + '" r="' + radius + '" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="' + FOCUS_RING_STROKE + '" />' +
    '<circle id="focus-ring-progress" cx="' + FOCUS_RING_SIZE / 2 + '" cy="' + FOCUS_RING_SIZE / 2 + '" r="' + radius + '" fill="none" stroke="url(#velora-focus-ring)" stroke-width="' + FOCUS_RING_STROKE + '" stroke-linecap="round" stroke-dasharray="' + circumference + '" stroke-dashoffset="' + dashOffset + '" style="transition:stroke-dashoffset .3s" />' +
    "</svg>" +
    '<div class="focus-center"><span class="focus-clock" id="focus-clock">' + formatClock(focus.remainingMs) + '</span>' +
    '<span class="focus-status">' + statusLabel + "</span></div></div>" +
    '<div class="row-wrap mt-5" style="justify-content:center">' + controls + "</div>" +
    (focus.status === "done"
      ? '<p class="mt-4 text-sm text-secondary">Nice work — the session is in your history. Reset or start again when ready.</p>'
      : "") +
    "</section>";

  var side =
    '<div class="col gap-6">' +
    glassCard(
      { title: "Focus today", subtitle: "Total time in the zone" },
      '<p class="focus-total">' + formatMinutes(todayTotal) + "</p>" +
        '<p class="mt-1 text-sm text-secondary">across ' + todaySessions.length + " session(s) today</p>"
    ) +
    glassCard(
      { title: "Session history", subtitle: "Most recent first" },
      history.length === 0
        ? '<p class="empty-note">No focus sessions yet — your first one will show up here.</p>'
        : '<ul class="history-list">' +
          history.map(function (session) {
            var when = new Date(session.startedAt);
            var taskTitle = session.taskId && taskById.get(session.taskId) ? taskById.get(session.taskId).title : undefined;
            return (
              '<li class="history-row"><div class="grow"><p class="truncate text-sm" title="' + esc(taskTitle || "No task linked") + '">' +
              esc(taskTitle || "Free focus") + '</p><p class="text-xs text-faint">' +
              when.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " · " +
              when.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) + "</p></div>" +
              '<span class="badge ' + (session.completed ? "badge-done" : "badge-plain") + '">' + (session.completed ? "Completed" : "Ended early") + "</span>" +
              '<span class="history-mins">' + session.minutes + "m</span></li>"
            );
          }).join("") +
          "</ul>"
    ) +
    "</div>";

  return '<div class="focus-grid">' + timerCard + side + "</div>";
}

/* ---- Team view ---- */

function viewTeam() {
  var session = getSession();
  var account = currentAccount();

  if (session && session.kind === "account" && account && account.type === "regular") {
    return glassCard(
      { title: "Team", subtitle: "An Organization feature" },
      '<p class="text-sm text-secondary" style="line-height:1.6;padding:8px 0">Team workspaces are part of VELORA Organization accounts. Your Regular account is a personal workspace — everything you create here is yours alone.</p>'
    );
  }

  var isDemo = !!session && session.kind === "demo";
  var orgName = isDemo ? "Your Organization" : account && account.orgName ? account.orgName : "Organization";
  var ownerName = isDemo ? "You (the owner)" : account ? account.name : "Owner";

  return (
    '<div class="view-stack">' +
    '<div class="px-1"><h2 style="font-size:30px;font-weight:600;letter-spacing:-0.01em">' + esc(orgName) + "</h2>" +
    '<p class="mt-1 text-secondary">' +
    (isDemo
      ? "Organization feature preview — this is what business accounts see."
      : "Your organization workspace — team features grow from here.") +
    "</p>" +
    (isDemo ? '<span class="team-badge">Organization feature preview</span>' : "") +
    "</div>" +
    glassCard(
      { title: "Members", subtitle: "People with access to this organization" },
      '<ul class="col gap-2"><li class="habit-row"><span class="avatar" style="height:36px;width:36px" aria-hidden="true">' +
        esc(ownerName.charAt(0).toUpperCase()) + '</span><span class="grow"><span style="display:block" class="truncate text-sm font-medium">' +
        esc(ownerName) + '</span><span style="display:block" class="text-xs text-secondary">' +
        (isDemo ? "Demo preview" : esc(account ? account.email : "")) + "</span></span>" +
        '<span class="badge badge-plain">Owner — you</span></li></ul>' +
        '<p class="mt-4 text-sm text-secondary">Invite members — coming soon. Organization accounts will be able to invite teammates by email and work in shared projects.</p>'
    ) +
    "</div>"
  );
}

/* ---- Settings view ---- */

function afterRenderSettings() {
  var session = getSession();
  var account = currentAccount();
  var st = ui.settings;
  if (!session || session.kind !== "account" || !account) return;

  if (st.factorLoadedFor !== account.id) {
    st.factorLoadedFor = account.id;
    st.factorLoading = true;
    getVerifiedTotpFactor().then(function (f) {
      st.factor = f;
      st.factorLoading = false;
      if (ui.route === "settings") renderView();
    });
    getIdentities().then(function (result) {
      st.identities = result.identities;
      st.identitiesError = result.error || "";
      if (ui.route === "settings") renderView();
    });
  }
}

function settingsNoteHtml(message, tone) {
  return noteMsgHtml(message, tone);
}

function viewSettings() {
  var session = getSession();
  var account = currentAccount();
  var isDemo = !!session && session.kind === "demo";
  var st = ui.settings;
  var mfaOn = st.factor !== null;

  var html = '<div class="settings-wrap">';
  html += '<div class="page-head px-1"><h2>Settings</h2><p>Your account and security.</p></div>';

  if (isDemo) {
    html +=
      '<p class="note-msg" style="border-color:rgba(201,168,106,.4);background:rgba(201,168,106,.1);color:var(--text-primary)">You\'re in the demo — a public tutorial with no real account, so security settings are view-only here. Create a free account to use passwords and 2-Step Verification for real.</p>';
  }

  /* Account */
  var accountBody;
  if (isDemo) {
    accountBody =
      '<dl class="kv-list"><div class="kv-row"><dt>Workspace</dt><dd>Demo workspace (tutorial)</dd></div>' +
      '<div class="kv-row"><dt>Data</dt><dd>Sample data only</dd></div></dl>';
  } else if (account) {
    accountBody =
      '<dl class="kv-list"><div class="kv-row"><dt>Name</dt><dd>' + esc(account.name) + "</dd></div>" +
      '<div class="kv-row"><dt>Email</dt><dd>' + esc(account.email) + "</dd></div>" +
      '<div class="kv-row"><dt>Account type</dt><dd>' + (account.type === "organization" ? "Organization" : "Regular") + "</dd></div>" +
      (account.type === "organization"
        ? '<div class="kv-row"><dt>Organization</dt><dd>' + esc(account.orgName || "") + "</dd></div>"
        : "") +
      "</dl>";
  } else {
    accountBody = "";
  }
  html += glassCard({ title: "Account", subtitle: "Who you're signed in as" }, accountBody);

  /* Connected accounts */
  html += glassCard({ title: "Connected accounts", subtitle: "Other ways to sign in to this same account" }, connectedAccountsHtml(isDemo, account));

  /* Security */
  html += glassCard({ title: "Security", subtitle: "Password and 2-Step Verification", strong: true }, securityHtml(isDemo, account, mfaOn));

  html +=
    '<p class="px-1 text-xs text-faint" style="line-height:1.6">Accounts are secured by Supabase. Sign-in codes come from your authenticator app — Supabase MFA has no email/SMS codes and no recovery codes, so keep your authenticator app backed up.</p>';
  html += "</div>";
  return html;
}

function connectedAccountsHtml(isDemo, account) {
  var st = ui.settings;
  if (isDemo) {
    return '<p class="text-sm text-secondary" style="line-height:1.6">The demo has no connected accounts — it\'s a public tutorial. Real accounts can link GitHub here and then sign in with it.</p>';
  }
  if (st.identities === null) {
    return '<p class="pulse text-sm text-secondary">Loading your connected accounts…</p>';
  }
  var identities = st.identities;
  var html = '<div class="col gap-3">';

  var emailIdentity = identities.find(function (i) { return i.provider === "email"; });
  if (emailIdentity) {
    var emailData = emailIdentity.identity_data || {};
    var shownEmail = (typeof emailData.email === "string" ? emailData.email : "") || (account ? account.email : "");
    html +=
      '<div class="identity-row"><div class="identity-left"><span class="identity-avatar">@</span><div>' +
      '<p class="text-sm font-medium">Email &amp; password</p><p class="text-xs text-faint">' + esc(shownEmail) + "</p></div></div>" +
      '<span class="badge badge-done">Linked</span></div>';
  }

  var ghIdentity = identities.find(function (i) { return i.provider === "github"; });
  var isLastIdentity = identities.length <= 1;
  html += '<div class="identity-row"><div class="identity-left"><span class="identity-avatar" style="color:var(--text-primary)">' + ICON_GITHUB + "</span><div>" +
    '<p class="text-sm font-medium">GitHub</p><p class="text-xs text-faint">' + (ghIdentity ? "Linked" : "Not linked") + "</p></div></div>";
  if (ghIdentity) {
    html +=
      '<div class="row gap-2" style="flex:none"><span class="badge badge-done">Linked</span>' +
      '<button type="button" class="btn-ghost btn-small" data-action="unlink-github" data-identity="' + ghIdentity.id + '"' +
      (isLastIdentity || st.linkBusy ? " disabled" : "") +
      (isLastIdentity ? ' title="You can\'t unlink your only sign-in method"' : "") + ">" +
      (st.linkBusy === "github" ? "Unlinking…" : "Unlink") + "</button></div>";
  } else {
    html +=
      '<button type="button" class="btn-ghost btn-small" style="flex:none" data-action="link-github"' +
      (st.linkBusy ? " disabled" : "") + ">" + (st.linkBusy === "github" ? "Opening…" : "Link GitHub") + "</button>";
  }
  html += "</div>";

  if (identities.length <= 1 && identities.some(function (i) { return i.provider !== "email"; })) {
    html += '<p class="text-xs text-faint" style="line-height:1.6">Your only sign-in method can\'t be unlinked — link another one first if you want to remove it.</p>';
  }
  html += settingsNoteHtml(st.identitiesError);
  html += settingsNoteHtml(st.linkMessage, st.linkOk ? "ok" : "error");
  html +=
    '<p class="text-xs text-faint" style="line-height:1.6">Linking needs “Allow manual linking” enabled in Supabase, and the provider activated there with its OAuth keys — the owner is enabling that separately. Until then the Link button may report that the provider isn\'t switched on yet.</p>';
  html += "</div>";
  return html;
}

function securityHtml(isDemo, account, mfaOn) {
  var st = ui.settings;
  var html = "";

  /* Change password */
  html += '<h3 class="text-sm font-semibold">Change password</h3>';
  html +=
    '<form class="form-stack mt-3" data-form="change-password">' +
    '<div><label class="label" for="pw-current">Current password</label>' +
    passwordFieldHtml({ id: "pw-current", value: st.currentPw, placeholder: "Current password", autoComplete: "current-password", visible: !!st.pwVisibleCurrent, ariaLabel: "Current password" }) + "</div>" +
    '<div><label class="label" for="pw-new">New password</label>' +
    passwordFieldHtml({ id: "pw-new", value: st.newPw, placeholder: "New password", autoComplete: "new-password", showStrength: true, visible: !!st.pwVisibleNew, ariaLabel: "New password" }) + "</div>" +
    settingsNoteHtml(st.pwMessage, st.pwOk ? "ok" : "error") +
    '<div><button type="submit" class="btn-ghost" style="padding:8px 16px;font-size:14px"' +
    (isDemo || st.pwBusy ? " disabled" : "") + ">" + (st.pwBusy ? "Changing…" : "Change password") + "</button></div></form>";

  html += '<hr class="divider-line" />';

  /* 2-Step Verification */
  html +=
    '<div class="row" style="align-items:flex-start;justify-content:space-between">' +
    '<div><h3 class="text-sm font-semibold">2-Step Verification</h3>' +
    '<p class="mt-1 text-sm text-secondary" style="max-width:448px;line-height:1.6">Add a second step when you sign in: a 6-digit code from an authenticator app (Google Authenticator, Authy, 1Password…), on top of your password.</p></div>' +
    '<span class="status-pill' + (!isDemo && !st.factorLoading && mfaOn ? " on" : "") + '">' +
    (isDemo || st.factorLoading ? "Off" : mfaOn ? "On" : "Off") + "</span></div>";

  html += '<div class="mt-3">' + settingsNoteHtml(st.mfaMessage, "ok") + "</div>";

  if (isDemo) {
    html += '<p class="mt-4 text-sm text-secondary">The demo has no 2-Step Verification — it\'s a public tutorial anyone can enter. Real accounts can turn it on here.</p>';
  } else if (st.factorLoading) {
    html += '<p class="mt-4 pulse text-sm text-secondary">Checking your security settings…</p>';
  } else if (mfaOn) {
    html +=
      '<div class="col gap-4 mt-4"><p class="text-sm text-secondary" style="line-height:1.6">2-Step Verification is protecting this account. There are no recovery codes — if you lose access to your authenticator app, keep its own backup/sync turned on (Authy and 1Password offer this), or contact support to have 2-Step Verification reset.</p>' +
      '<form class="form-stack" data-form="mfa-disable"><div><label class="label" for="totp-disable-code">Turn it off — enter a current code from your authenticator app</label>' +
      '<input id="totp-disable-code" class="glass-input field-input code-input" style="max-width:320px" data-sfield="disableCode" value="' + esc(st.disableCode) + '" placeholder="123456" inputmode="numeric" autocomplete="one-time-code" /></div>' +
      settingsNoteHtml(st.disableError) +
      '<div><button type="submit" class="btn-ghost" style="padding:8px 16px;font-size:14px"' + (st.disableBusy ? " disabled" : "") + ">" +
      (st.disableBusy ? "Turning off…" : "Turn off 2-Step Verification") + "</button></div></form></div>";
  } else if (st.setup) {
    var setup = st.setup;
    var qrHtml = setup.qrCode.indexOf("data:") === 0
      ? '<img src="' + setup.qrCode + '" alt="QR code for authenticator setup" width="180" height="180" />'
      : setup.qrCode; // raw SVG string from Supabase
    html +=
      '<form class="col gap-4 mt-4" data-form="mfa-confirm">' +
      '<ol class="steps-list"><li>Scan this QR code with your authenticator app:</li></ol>' +
      '<div class="qr-box"><div class="qr-inner">' + qrHtml + "</div></div>" +
      '<p class="text-sm text-secondary">…or add the account manually with this secret key:</p>' +
      '<p class="secret-key">' + esc(formatSecret(setup.secret)) + "</p>" +
      '<p class="secret-uri" style="margin-top:-8px">' + esc(setup.uri) + "</p>" +
      '<ol class="steps-list" start="2"><li>Enter the 6-digit code the app shows for VELORA to confirm it works:</li></ol>' +
      '<div><label class="label" for="totp-setup-code">Confirmation code</label>' +
      '<input id="totp-setup-code" class="glass-input field-input code-input" style="max-width:320px" data-sfield="setupCode" value="' + esc(st.setupCode) + '" placeholder="123456" inputmode="numeric" autocomplete="one-time-code" /></div>' +
      settingsNoteHtml(st.setupError) +
      '<div class="row gap-2"><button type="submit" class="btn-silver" style="padding:8px 16px;font-size:14px"' + (st.setupBusy ? " disabled" : "") + ">" +
      (st.setupBusy ? "Confirming…" : "Confirm & turn on") + "</button>" +
      '<button type="button" class="btn-ghost" style="padding:8px 16px;font-size:14px" data-action="mfa-cancel-setup">Cancel</button></div></form>';
  } else {
    html +=
      '<div class="mt-4">' + settingsNoteHtml(st.setupError) +
      '<button type="button" class="btn-silver" style="padding:8px 16px;font-size:14px;margin-top:4px" data-action="mfa-begin-setup"' +
      (!account || st.setupBusy ? " disabled" : "") + ">" + (st.setupBusy ? "Starting…" : "Set up 2-Step Verification") + "</button></div>";
  }
  return html;
}

/* ------------------------------------------------- 8. global search ----- */

function computeSearchGroups(query) {
  var q = query.trim().toLowerCase();
  if (!q) return [];
  var state = ensureState();
  function matches(text) { return String(text || "").toLowerCase().indexOf(q) !== -1; }
  var all = [
    { type: "Tasks", results: state.tasks.filter(function (t) { return matches(t.title); }).map(function (t) { return { id: t.id, label: t.title, route: "tasks" }; }) },
    { type: "Notes", results: state.notes.filter(function (n) { return matches(n.title) || matches(n.body); }).map(function (n) { return { id: n.id, label: n.title || "Untitled note", route: "notes" }; }) },
    { type: "Projects", results: state.projects.filter(function (p) { return matches(p.name); }).map(function (p) { return { id: p.id, label: p.name, route: "projects" }; }) },
    { type: "Goals", results: state.goals.filter(function (g) { return matches(g.title); }).map(function (g) { return { id: g.id, label: g.title, route: "goals" }; }) },
    { type: "Habits", results: state.habits.filter(function (h) { return matches(h.name); }).map(function (h) { return { id: h.id, label: h.name, route: "habits" }; }) },
  ];
  var remaining = 8; // MAX_RESULTS across groups, keeping group order
  return all
    .map(function (group) {
      var results = group.results.slice(0, Math.max(0, remaining));
      remaining -= results.length;
      return { type: group.type, results: results };
    })
    .filter(function (group) { return group.results.length > 0; });
}

function renderSearchDropdown() {
  var slot = document.getElementById("search-dropdown-slot");
  var input = document.getElementById("global-search");
  if (!slot || !input) return;
  var q = input.value.trim();
  if (!q) { slot.innerHTML = ""; return; }
  var groups = computeSearchGroups(q);
  var html = '<div class="glass-panel-strong search-dropdown">';
  if (groups.length === 0) {
    html += '<p class="search-empty">No matches for “' + esc(q) + '”.</p>';
  }
  groups.forEach(function (group) {
    html += '<div><p class="search-group-label">' + esc(group.type) + "</p>";
    group.results.forEach(function (result) {
      html +=
        '<button type="button" class="search-result" data-action="search-go" data-route="' + result.route + '" title="' +
        esc(result.label) + '">' + esc(result.label) + "</button>";
    });
    html += "</div>";
  });
  html += "</div>";
  slot.innerHTML = html;
}

function closeSearchDropdown() {
  var slot = document.getElementById("search-dropdown-slot");
  if (slot) slot.innerHTML = "";
}

/* ------------------------------------------------- event wiring --------- */

function pwEyeSvg(visible) {
  var paths = visible
    ? '<path d="M3 3l18 18" /><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c7 0 10 7 10 7a17.6 17.6 0 0 1-3.2 3.9M6.6 6.6A16.9 16.9 0 0 0 2 12s3 7 10 7a9.9 9.9 0 0 0 4.4-1.3" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />'
    : '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />';
  return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
}

/** Live-update a password strength meter next to `input` (no re-render). */
function updateStrengthDom(input) {
  var wrap = input.closest(".pw-wrap");
  if (!wrap || !wrap.parentElement) return;
  var strengthEl = wrap.parentElement.querySelector(".strength");
  if (!strengthEl) return;
  var s = passwordStrength(input.value);
  var bars = strengthEl.querySelectorAll(".strength-bars span");
  bars.forEach(function (bar, i) {
    bar.style.background = s.score >= i + 1 ? STRENGTH_COLORS[s.score] : "rgba(255,255,255,0.12)";
  });
  var labelEl = strengthEl.querySelector("[data-strength-label]");
  if (labelEl) {
    labelEl.innerHTML = input.value
      ? 'Password strength: <span style="color:' + STRENGTH_COLORS[s.score] + '">' + s.label + "</span>" +
        (s.score < 3 ? ' <span class="text-faint">— longer, with capitals, numbers or symbols, is stronger.</span>' : "")
      : "";
  }
}

/* ---- click delegation: every button in the app carries data-action ---- */
document.addEventListener("click", function (e) {
  var el = e.target.closest("[data-action]");
  if (!el) return;
  var action = el.getAttribute("data-action");
  var id = el.getAttribute("data-id");
  var w = ui.w;
  var st = ui.settings;

  switch (action) {
    /* shell */
    case "exit-demo":
      exitDemo();
      break;
    case "sign-out":
      signOut();
      break;

    /* welcome */
    case "toggle-card": {
      var card = el.getAttribute("data-card");
      w.createError = "";
      w.verifyEmail = null;
      w.openCard = w.openCard === card ? null : card;
      renderAll();
      break;
    }
    case "enter-demo":
      enterDemo();
      break;
    case "resend-verification": {
      if (!w.verifyEmail) break;
      w.resendState = "sending";
      w.resendMessage = "";
      renderAll();
      resendVerificationEmail(w.verifyEmail).then(function (result) {
        if (result.ok) {
          w.resendState = "sent";
          w.resendMessage = "Another verification email is on its way to " + w.verifyEmail + ".";
        } else {
          w.resendState = "failed";
          w.resendMessage = result.message;
        }
        w.resendCooldown = 30;
        renderAll();
      });
      break;
    }
    case "oauth-github": {
      w.oauthError = "";
      w.signInError = "";
      w.oauthBounce = null;
      w.oauthNotice = "You're being taken to GitHub to approve sign-in — after approving, you'll be brought back here signed in.";
      w.oauthBusy = true;
      renderAll();
      signInWithProvider("github").then(function (result) {
        w.oauthBusy = false;
        if (!result.ok) {
          w.oauthNotice = "";
          w.oauthError = result.message;
          renderAll();
        }
      });
      break;
    }
    case "mfa-back":
      w.totpError = "";
      w.totpCode = "";
      signOut();
      break;
    case "toggle-pw": {
      var input = document.getElementById(el.getAttribute("data-target"));
      if (input) {
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        el.setAttribute("aria-label", show ? "Hide password" : "Show password");
        el.setAttribute("title", show ? "Hide password" : "Show password");
        el.innerHTML = pwEyeSvg(show);
        /* keep the render-time flag in sync so re-renders preserve it */
        var targetId = el.getAttribute("data-target");
        if (targetId === "reg-password") w["pwVisible-reg"] = show;
        else if (targetId === "org-password") w["pwVisible-org"] = show;
        else if (targetId === "signin-password") w["pwVisible-signin"] = show;
        else if (targetId === "pw-current") st.pwVisibleCurrent = show;
        else if (targetId === "pw-new") st.pwVisibleNew = show;
        input.focus();
      }
      break;
    }

    /* dashboard demo tour */
    case "tour-log-focus":
      actions.addFocusSession({ minutes: 25, completed: true });
      break;

    /* tasks */
    case "delete-task":
      actions.deleteTask(id);
      break;

    /* notes */
    case "note-new": {
      var note = actions.addNote();
      ui.editingNoteId = note.id;
      ui.noteDraft = { id: note.id, title: note.title, body: note.body };
      renderView();
      break;
    }
    case "note-open":
      ui.editingNoteId = id;
      ui.noteDraft = null; // rebuilt from the note in the editor renderer
      renderView();
      break;
    case "note-back":
      ui.editingNoteId = null;
      ui.noteDraft = null;
      renderView();
      break;
    case "note-pin":
      actions.togglePinNote(id);
      break;
    case "note-delete":
      delete ui.confirming["note:" + id];
      if (ui.editingNoteId === id) ui.editingNoteId = null;
      actions.deleteNote(id);
      break;

    /* confirm-delete widget */
    case "confirm-ask":
      ui.confirming[el.getAttribute("data-key")] = true;
      renderView();
      break;
    case "confirm-cancel":
      delete ui.confirming[el.getAttribute("data-key")];
      renderView();
      break;

    /* projects */
    case "project-open":
      ui.projectId = id;
      renderView();
      break;
    case "project-back":
      ui.projectId = null;
      renderView();
      break;
    case "project-archive": {
      var project = ensureState().projects.find(function (p) { return p.id === id; });
      if (project) actions.updateProject(id, { archived: !project.archived });
      break;
    }
    case "project-color":
      ui.projectColor = el.getAttribute("data-color");
      renderView();
      break;
    case "project-delete":
      delete ui.confirming["project:" + id];
      if (ui.projectId === id) ui.projectId = null;
      actions.deleteProject(id);
      break;

    /* calendar */
    case "cal-select":
      ui.calSelected = el.getAttribute("data-date");
      renderView();
      break;
    case "cal-toggle-task":
      ui.calSelected = el.getAttribute("data-date");
      actions.toggleTask(id);
      break;
    case "cal-prev":
      ui.calCursor = new Date(ui.calCursor.getFullYear(), ui.calCursor.getMonth() - 1, 1);
      renderView();
      break;
    case "cal-next":
      ui.calCursor = new Date(ui.calCursor.getFullYear(), ui.calCursor.getMonth() + 1, 1);
      renderView();
      break;
    case "cal-today": {
      var now = new Date();
      ui.calCursor = new Date(now.getFullYear(), now.getMonth(), 1);
      ui.calSelected = todayKey();
      renderView();
      break;
    }

    /* goals */
    case "goal-expand":
      ui.expandedGoals[id] = !ui.expandedGoals[id];
      renderView();
      break;
    case "milestone-delete":
      actions.deleteMilestone(el.getAttribute("data-goal"), id);
      break;
    case "goal-delete":
      delete ui.confirming["goal:" + id];
      actions.deleteGoal(id);
      break;

    /* habits */
    case "habit-check-today":
      actions.toggleCheckIn(id, todayKey());
      break;
    case "habit-toggle-day":
      actions.toggleCheckIn(id, el.getAttribute("data-date"));
      break;
    case "habit-delete":
      delete ui.confirming["habit:" + id];
      actions.deleteHabit(id);
      break;

    /* focus */
    case "focus-preset":
      focus.preset = Number(el.getAttribute("data-min"));
      if (focus.status === "idle") focus.remainingMs = focusDurationMin() * 60 * 1000;
      renderView();
      break;
    case "focus-start":
      focusStart();
      break;
    case "focus-pause":
      focusPause();
      break;
    case "focus-finish":
      focusFinishEarly();
      break;
    case "focus-reset":
      focusReset();
      break;

    /* settings */
    case "link-github": {
      st.linkMessage = "";
      st.linkBusy = "github";
      renderView();
      linkProvider("github").then(function (result) {
        st.linkBusy = null;
        if (!result.ok) {
          st.linkOk = false;
          st.linkMessage = result.message;
          renderView();
        }
      });
      break;
    }
    case "unlink-github": {
      var identity = (st.identities || []).find(function (i) { return i.id === el.getAttribute("data-identity"); });
      if (!identity) break;
      st.linkMessage = "";
      st.linkBusy = "github";
      renderView();
      unlinkProvider(identity).then(function (result) {
        st.linkBusy = null;
        st.linkOk = result.ok;
        if (result.ok) {
          st.linkMessage = "GitHub unlinked. You can no longer sign in with it.";
          getIdentities().then(function (res) {
            st.identities = res.identities;
            st.identitiesError = res.error || "";
            renderView();
          });
        } else {
          st.linkMessage = result.message;
          renderView();
        }
      });
      break;
    }
    case "mfa-begin-setup": {
      st.setupError = "";
      st.mfaMessage = "";
      st.setupBusy = true;
      renderView();
      enrollTotp().then(function (result) {
        st.setupBusy = false;
        if (result.ok) {
          st.setup = { factorId: result.factorId, qrCode: result.qrCode, secret: result.secret, uri: result.uri };
          st.setupCode = "";
        } else {
          st.setupError = result.message;
        }
        renderView();
      });
      break;
    }
    case "mfa-cancel-setup":
      if (st.setup) cancelTotpEnrollment(st.setup.factorId);
      st.setup = null;
      st.setupCode = "";
      st.setupError = "";
      renderView();
      break;

    /* search */
    case "search-go":
      closeSearchDropdown();
      window.location.hash = "#/" + el.getAttribute("data-route");
      break;
  }
});

/* ---- change delegation (checkboxes + selects) ---- */
document.addEventListener("change", function (e) {
  var el = e.target;
  var changeAction = el.getAttribute && el.getAttribute("data-action-change");
  if (changeAction === "toggle-task") actions.toggleTask(el.getAttribute("data-id"));
  else if (changeAction === "toggle-checkin") actions.toggleCheckIn(el.getAttribute("data-id"));
  else if (changeAction === "toggle-milestone") actions.toggleMilestone(el.getAttribute("data-goal"), el.getAttribute("data-id"));

  if (el.id === "task-filter") {
    ui.taskFilter = el.value;
    renderView();
  } else if (el.id === "show-archived") {
    ui.showArchived = el.checked;
    renderView();
  } else if (el.id === "focus-task") {
    focus.taskId = el.value;
  }
});

/* ---- input delegation (live fields that must not lose focus) ---- */
document.addEventListener("input", function (e) {
  var el = e.target;
  if (!el || !el.id && !el.getAttribute) return;

  /* welcome form drafts live in ui.w so re-renders keep them */
  var wfield = el.getAttribute && el.getAttribute("data-wfield");
  if (wfield) ui.w[wfield] = el.value;
  if (el.id === "reg-password" || el.id === "org-password") {
    ui.w.password = el.value;
    updateStrengthDom(el);
  }
  if (el.id === "signin-password") ui.w.signInPassword = el.value;

  /* settings drafts */
  var sfield = el.getAttribute && el.getAttribute("data-sfield");
  if (sfield) ui.settings[sfield] = el.value;
  if (el.id === "pw-current") ui.settings.currentPw = el.value;
  if (el.id === "pw-new") {
    ui.settings.newPw = el.value;
    updateStrengthDom(el);
  }

  /* notes search: re-render, then restore focus + caret */
  if (el.id === "notes-search") {
    var caret = el.value.length;
    ui.notesQuery = el.value;
    renderView();
    var again = document.getElementById("notes-search");
    if (again) {
      again.focus();
      try { again.setSelectionRange(caret, caret); } catch (err) { /* type=search quirk */ }
    }
  }

  /* note editor: save as you type, silently (no re-render) */
  if (el.id === "note-title" || el.id === "note-body") {
    var noteId = ui.editingNoteId;
    if (noteId) {
      if (!ui.noteDraft || ui.noteDraft.id !== noteId) {
        var note = ensureState().notes.find(function (n) { return n.id === noteId; });
        ui.noteDraft = { id: noteId, title: note ? note.title : "", body: note ? note.body : "" };
      }
      if (el.id === "note-title") ui.noteDraft.title = el.value;
      else ui.noteDraft.body = el.value;
      var patch = el.id === "note-title" ? { title: el.value } : { body: el.value };
      var updatedAt = actions.updateNote(noteId, patch, true);
      var label = document.getElementById("note-updated");
      if (label) label.textContent = "Updated " + noteDateTimeLabel(updatedAt);
    }
  }

  /* focus custom minutes */
  if (el.id === "focus-custom") {
    focus.custom = el.value;
    if (focus.status === "idle") {
      focus.remainingMs = focusDurationMin() * 60 * 1000;
      updateFocusDom();
    }
  }

  /* global search */
  if (el.id === "global-search") renderSearchDropdown();
});

/* search focus/blur + escape */
document.addEventListener("focusin", function (e) {
  if (e.target.id === "global-search") renderSearchDropdown();
});
document.addEventListener("focusout", function (e) {
  var wrap = document.getElementById("search-wrap");
  if (!wrap) return;
  var from = e.target;
  var to = e.relatedTarget;
  if (wrap.contains(from) && !wrap.contains(to)) closeSearchDropdown();
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && e.target.id === "global-search") {
    e.target.value = "";
    closeSearchDropdown();
  }
});

/* ---- submit delegation: every form carries data-form ---- */
document.addEventListener("submit", function (e) {
  e.preventDefault();
  var form = e.target;
  var kind = form.getAttribute("data-form");
  var w = ui.w;
  var st = ui.settings;
  var val = function (inputId) {
    var input = document.getElementById(inputId);
    return input ? input.value : "";
  };

  switch (kind) {
    case "create-regular":
    case "create-org": {
      var type = kind === "create-org" ? "organization" : "regular";
      w.createError = "";
      w.verifyEmail = null;
      w.creating = true;
      renderAll();
      signUp({
        name: w.name, email: w.email, password: w.password,
        type: type, orgName: type === "organization" ? w.orgName : undefined,
      }).then(function (result) {
        w.creating = false;
        if (result.status === "error") {
          w.createError = result.message;
        } else if (result.status === "confirm-email") {
          w.verifyEmail = result.email;
          w.resendState = "idle";
          w.resendMessage = "";
          w.resendCooldown = 0;
          w.signInEmail = w.email;
          w.openCard = null;
        }
        renderAll();
      });
      break;
    }
    case "sign-in": {
      w.signInError = "";
      w.verifyEmail = null;
      w.signingIn = true;
      renderAll();
      signIn(w.signInEmail, w.signInPassword).then(function (result) {
        w.signingIn = false;
        if (result.status === "error") w.signInError = result.message;
        else if (result.status === "email-not-confirmed") {
          w.verifyEmail = result.email;
          w.resendState = "idle";
          w.resendMessage = "";
          w.resendCooldown = 0;
        } else if (result.status === "needs-mfa") {
          w.totpCode = "";
          w.totpError = "";
        }
        renderAll();
      });
      break;
    }
    case "mfa-verify": {
      w.totpError = "";
      w.verifying = true;
      renderAll();
      verifyMfaSignIn(w.totpCode).then(function (result) {
        w.verifying = false;
        if (!result.ok) w.totpError = result.message;
        renderAll();
      });
      break;
    }
    case "task-add": {
      var title = val("task-title").trim();
      if (!title) break;
      actions.addTask({
        title: title,
        priority: val("task-priority") || "medium",
        dueDate: val("task-due") || null,
        projectId: val("task-project") || null,
      });
      break;
    }
    case "project-create": {
      var name = val("project-name").trim();
      if (!name) break;
      actions.addProject({ name: name, description: val("project-desc").trim(), color: ui.projectColor });
      ui.projectColor = PROJECT_COLORS[0];
      renderView();
      break;
    }
    case "project-task-add": {
      var pTitle = val("ptask-title").trim();
      if (!pTitle) break;
      actions.addTask({
        title: pTitle,
        priority: val("ptask-priority") || "medium",
        dueDate: val("ptask-due") || null,
        projectId: form.getAttribute("data-id"),
      });
      break;
    }
    case "goal-create": {
      var gTitle = val("goal-title").trim();
      if (!gTitle) break;
      actions.addGoal({ title: gTitle, description: val("goal-desc").trim(), targetDate: val("goal-target") || null });
      break;
    }
    case "milestone-add": {
      var goalId = form.getAttribute("data-id");
      var input = form.querySelector("[data-ms-input]");
      var mTitle = input ? input.value.trim() : "";
      if (!mTitle) break;
      actions.addMilestone(goalId, mTitle);
      break;
    }
    case "habit-create": {
      var hName = val("habit-name").trim();
      if (!hName) break;
      actions.addHabit({ name: hName, frequency: val("habit-frequency") || "daily" });
      break;
    }
    case "change-password": {
      if (!currentAccount()) break;
      st.pwBusy = true;
      renderView();
      changePassword(st.currentPw, st.newPw).then(function (result) {
        st.pwBusy = false;
        st.pwOk = result.ok;
        st.pwMessage = result.ok ? "Password changed." : result.message;
        if (result.ok) {
          st.currentPw = "";
          st.newPw = "";
        }
        renderView();
      });
      break;
    }
    case "mfa-confirm": {
      if (!st.setup) break;
      st.setupBusy = true;
      renderView();
      confirmTotpEnrollment(st.setup.factorId, st.setupCode).then(function (result) {
        st.setupBusy = false;
        if (!result.ok) {
          st.setupError = result.message;
        } else {
          st.factor = { id: st.setup.factorId, friendlyName: "Authenticator app" };
          st.setup = null;
          st.setupCode = "";
          st.setupError = "";
          st.mfaMessage = "2-Step Verification is on.";
        }
        renderView();
      });
      break;
    }
    case "mfa-disable": {
      if (!st.factor) break;
      st.disableBusy = true;
      renderView();
      disableTotp(st.factor.id, st.disableCode).then(function (result) {
        st.disableBusy = false;
        if (!result.ok) {
          st.disableError = result.message;
        } else {
          st.factor = null;
          st.disableCode = "";
          st.disableError = "";
          st.mfaMessage = "2-Step Verification is off.";
        }
        renderView();
      });
      break;
    }
  }
});

/* ------------------------------------------------- boot ----------------- */

/**
 * OAuth bounce-back: if the provider returned with an error in the query
 * string or hash (e.g. the user cancelled on GitHub), surface it as an
 * alert and clean the params so a refresh doesn't show it again.
 */
function captureOAuthBounce() {
  var query = new URLSearchParams(window.location.search);
  var hashRaw = window.location.hash.replace(/^#/, "");
  var hash = new URLSearchParams(hashRaw.charAt(0) === "/" ? "" : hashRaw);
  var error = query.get("error") || hash.get("error");
  var description = query.get("error_description") || hash.get("error_description");
  if (!error && !description) return;

  var message = description || error || "";
  ui.w.oauthBounce = message;
  // The Settings page shows link bounce-backs in its Connected accounts card.
  ui.settings.linkMessage = message;
  ui.settings.linkOk = false;

  var url = new URL(window.location.href);
  ["error", "error_code", "error_description"].forEach(function (key) {
    url.searchParams.delete(key);
    hash.delete(key);
  });
  var rest = hash.toString();
  var keepRoute = hashRaw.charAt(0) === "/" ? window.location.hash : "";
  url.hash = rest ? "#" + rest : keepRoute;
  window.history.replaceState({}, "", url.toString());
}

window.addEventListener("hashchange", function () {
  ui.route = routeFromHash();
  renderChrome();
  renderView();
});

/* Resend-verification cooldown ticker — updates just the button label. */
window.setInterval(function () {
  if (ui.w.resendCooldown <= 0) return;
  ui.w.resendCooldown -= 1;
  var btn = document.querySelector('[data-action="resend-verification"]');
  if (btn) {
    if (ui.w.resendCooldown > 0) {
      btn.textContent = "Resend available in " + ui.w.resendCooldown + "s";
      btn.disabled = true;
    } else {
      btn.textContent = "Resend verification email";
      btn.disabled = ui.w.resendState === "sending";
    }
  }
}, 1000);

ui.route = routeFromHash();
captureOAuthBounce();
initAuth();
renderAll();
