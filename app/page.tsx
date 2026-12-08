"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import DemoTour from "@/components/DemoTour";
import GlassCard from "@/components/GlassCard";
import ProgressRing from "@/components/ProgressRing";
import TaskListItem from "@/components/TaskListItem";
import {
  dateKey,
  getActiveProjects,
  getTodayTasks,
  goalProgress,
  habitStreak,
  isHabitDoneOn,
  projectProgress,
  todayKey,
  useVelora,
} from "@/lib/store";

/**
 * Dashboard — Phase 1 (see docs/productivity-hub.md "Dashboard widgets").
 * Greeting, today's tasks, active projects, this-week strip, goal rings,
 * habits today, and the Start Focus card — all wired to lib/store.
 */

function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** Monday–Sunday of the current week, with per-day open-task counts. */
function WeekStrip({ counts }: { counts: Map<string, number> }) {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7)); // rewind to Monday

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
  const today = dateKey(now);

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((d) => {
        const key = dateKey(d);
        const count = counts.get(key) ?? 0;
        const isToday = key === today;
        return (
          <div
            key={key}
            className={`flex flex-col items-center gap-1 rounded-control border px-1 py-2.5 ${
              isToday
                ? "border-white/25 bg-white/10"
                : "border-white/5 bg-white/[0.03]"
            }`}
          >
            <span className="text-[10px] uppercase tracking-wider text-mist-faint">
              {d.toLocaleDateString("en-US", { weekday: "narrow" })}
            </span>
            <span
              className={`text-sm font-semibold ${isToday ? "text-mist-primary" : "text-mist-secondary"}`}
            >
              {d.getDate()}
            </span>
            <span
              className={`h-1.5 w-1.5 rounded-full ${count > 0 ? "bg-silver-mid" : "bg-white/10"}`}
              title={count > 0 ? `${count} task${count === 1 ? "" : "s"} due` : "Nothing due"}
            />
          </div>
        );
      })}
    </div>
  );
}

export default function DashboardPage() {
  const { state, actions } = useVelora();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const todayTasks = useMemo(() => getTodayTasks(state).slice(0, 5), [state]);
  const todayTotal = useMemo(() => getTodayTasks(state).length, [state]);
  const activeProjects = useMemo(() => getActiveProjects(state), [state]);
  const projectById = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects],
  );

  const weekCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of state.tasks) {
      if (!task.completed && task.dueDate) {
        counts.set(task.dueDate, (counts.get(task.dueDate) ?? 0) + 1);
      }
    }
    return counts;
  }, [state.tasks]);

  const recentNotes = useMemo(
    () =>
      [...state.notes]
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
        .slice(0, 3),
    [state.notes],
  );

  const today = todayKey();
  const dateLine = mounted
    ? new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    : "";

  return (
    <div className="flex flex-col gap-6">
      {/* Greeting */}
      <div className="px-1">
        <h2 className="text-3xl font-semibold tracking-tight text-mist-primary">
          {mounted ? greetingFor(new Date()) : "Welcome"}
        </h2>
        <p className="mt-1 text-mist-secondary">
          {dateLine} — here is your day at a glance.
        </p>
      </div>

      {/* Demo tour — renders only in demo sessions */}
      <DemoTour />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Today's tasks */}
        <GlassCard
          title="Today's Tasks"
          subtitle={
            todayTotal > 0
              ? `${todayTotal} need${todayTotal === 1 ? "s" : ""} attention today (incl. overdue)`
              : "Nothing due today"
          }
          className="lg:col-span-2"
        >
          {todayTasks.length === 0 ? (
            <p className="py-4 text-sm text-mist-secondary">
              All clear — nothing due today. Enjoy the calm, or plan ahead in Tasks.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {todayTasks.map((task) => (
                <TaskListItem
                  key={task.id}
                  task={task}
                  project={task.projectId ? projectById.get(task.projectId) ?? null : null}
                  onToggle={actions.toggleTask}
                />
              ))}
            </ul>
          )}
          <Link href="/tasks" className="btn-ghost mt-4 inline-block px-4 py-2 text-sm">
            Open Tasks
          </Link>
        </GlassCard>

        {/* Start Focus */}
        <GlassCard title="Start Focus" subtitle="Deep work, one session at a time" strong>
          <div className="flex min-h-[96px] flex-col items-start justify-center gap-3">
            <p className="text-sm text-mist-secondary">
              Pick a task, start the timer, and focus without distractions.
            </p>
            <Link href="/focus" className="btn-silver px-4 py-2 text-sm">
              Start a focus session
            </Link>
          </div>
        </GlassCard>

        {/* Active projects */}
        <GlassCard title="Active Projects" subtitle="Progress across your projects" className="lg:col-span-2">
          {activeProjects.length === 0 ? (
            <p className="py-4 text-sm text-mist-secondary">
              No projects yet. Projects group your tasks and track their progress.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {activeProjects.map((project) => {
                const progress = projectProgress(state, project.id);
                return (
                  <li key={project.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-mist-primary">
                        <span
                          className="h-2.5 w-2.5 flex-none rounded-full"
                          style={{ backgroundColor: project.color }}
                          aria-hidden
                        />
                        <span className="truncate">{project.name}</span>
                      </span>
                      <span className="flex-none text-xs text-mist-secondary">
                        {progress.done}/{progress.total} tasks · {progress.percent}%
                      </span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-white/10"
                      role="progressbar"
                      aria-valuenow={progress.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${project.name} progress`}
                    >
                      <div
                        className="h-full rounded-full bg-silver-accent transition-[width] duration-500"
                        style={{ width: `${progress.percent}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/projects" className="btn-ghost mt-4 inline-block px-4 py-2 text-sm">
            Open Projects
          </Link>
        </GlassCard>

        {/* This week */}
        <GlassCard title="This Week" subtitle="Open tasks by due date">
          {mounted ? (
            <WeekStrip counts={weekCounts} />
          ) : (
            <div className="min-h-[86px]" aria-hidden />
          )}
          <Link href="/calendar" className="btn-ghost mt-4 inline-block px-4 py-2 text-sm">
            Open Calendar
          </Link>
        </GlassCard>

        {/* Goals */}
        <GlassCard title="Goals" subtitle="Long-term goals and milestones">
          {state.goals.length === 0 ? (
            <p className="py-4 text-sm text-mist-secondary">
              No goals yet. Break a big goal into milestones and track it here.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {state.goals.slice(0, 3).map((goal) => {
                const progress = goalProgress(goal);
                return (
                  <li key={goal.id} className="flex items-center gap-4">
                    <ProgressRing value={progress.percent} size={58} strokeWidth={6} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-mist-primary">{goal.title}</p>
                      <p className="text-xs text-mist-secondary">
                        {progress.done} of {progress.total} milestones
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/goals" className="btn-ghost mt-4 inline-block px-4 py-2 text-sm">
            Open Goals
          </Link>
        </GlassCard>

        {/* Habits today */}
        <GlassCard title="Habits Today" subtitle="Daily check-ins and streaks" className="lg:col-span-2">
          {state.habits.length === 0 ? (
            <p className="py-4 text-sm text-mist-secondary">
              No habits yet. Add a habit and check it off here each day.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {state.habits.map((habit) => {
                const done = isHabitDoneOn(state, habit.id, today);
                const streak = habitStreak(state, habit.id);
                return (
                  <li
                    key={habit.id}
                    className="flex items-center gap-3 rounded-control border border-white/5 bg-white/[0.03] px-3 py-2.5"
                  >
                    <input
                      type="checkbox"
                      className="velora-check"
                      checked={done}
                      onChange={() => actions.toggleCheckIn(habit.id)}
                      aria-label={`Mark "${habit.name}" done today`}
                    />
                    <span
                      className={`flex-1 text-sm ${done ? "text-mist-secondary line-through" : "text-mist-primary"}`}
                    >
                      {habit.name}
                    </span>
                    <span className="text-xs text-mist-secondary">
                      {streak > 0 ? `${streak}-day streak` : "No streak yet"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/habits" className="btn-ghost mt-4 inline-block px-4 py-2 text-sm">
            Open Habits
          </Link>
        </GlassCard>

        {/* Recent notes */}
        <GlassCard title="Recent Notes" subtitle="Your latest writing">
          {recentNotes.length === 0 ? (
            <p className="py-4 text-sm text-mist-secondary">
              No notes yet. Jot down a thought and it will show up here.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {recentNotes.map((note) => {
                const snippet =
                  note.body
                    .split("\n")
                    .map((line) => line.trim())
                    .find(Boolean) ?? "";
                return (
                  <li key={note.id}>
                    <Link
                      href="/notes"
                      className="block rounded-control border border-white/5 bg-white/[0.03] px-3 py-2.5 transition-colors hover:bg-white/[0.06]"
                    >
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-mist-primary">
                          {note.title || "Untitled"}
                        </span>
                        {note.pinned && (
                          <span className="flex-none rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-mist-secondary">
                            Pinned
                          </span>
                        )}
                      </span>
                      {snippet && (
                        <span className="mt-0.5 block truncate text-xs text-mist-secondary">
                          {snippet}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/notes" className="btn-ghost mt-4 inline-block px-4 py-2 text-sm">
            Open Notes
          </Link>
        </GlassCard>
      </div>
    </div>
  );
}
