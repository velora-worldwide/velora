"use client";

import { useMemo, useState } from "react";
import GlassCard from "@/components/GlassCard";
import TaskListItem from "@/components/TaskListItem";
import {
  byPriorityThenDate,
  dateKey,
  parseKey,
  todayKey,
  useVelora,
  type Task,
} from "@/lib/store";

/**
 * Calendar — month view of tasks by due date. Chips toggle a task
 * complete in place; clicking a day selects it and the Agenda below
 * lists that day's tasks.
 */

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_CHIPS = 3;

/** The 42 day-keys (6 weeks) covering the month containing `cursor`. */
function monthGrid(cursor: Date): string[] {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay()); // back to Sunday
  const keys: string[] = [];
  const d = new Date(start);
  for (let i = 0; i < 42; i++) {
    keys.push(dateKey(d));
    d.setDate(d.getDate() + 1);
  }
  return keys;
}

export default function CalendarPage() {
  const { state, actions } = useVelora();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string>(() => todayKey());

  const today = todayKey();
  const days = useMemo(() => monthGrid(cursor), [cursor]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of state.tasks) {
      if (!task.dueDate) continue;
      const list = map.get(task.dueDate) ?? [];
      list.push(task);
      map.set(task.dueDate, list);
    }
    for (const list of map.values()) list.sort(byPriorityThenDate);
    return map;
  }, [state.tasks]);

  const projectById = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects],
  );

  const selectedTasks = tasksByDate.get(selected) ?? [];
  const monthLabel = cursor.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const selectedLabel = parseKey(selected).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  function moveMonth(delta: number) {
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  function goToday() {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelected(todayKey());
  }

  return (
    <div className="flex flex-col gap-6">
      <GlassCard
        strong
        title={monthLabel}
        subtitle="Tasks by due date — click a chip to complete it"
        action={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => moveMonth(-1)} className="btn-ghost px-3 py-1.5 text-sm" aria-label="Previous month">
              ←
            </button>
            <button type="button" onClick={goToday} className="btn-ghost px-3 py-1.5 text-sm">
              Today
            </button>
            <button type="button" onClick={() => moveMonth(1)} className="btn-ghost px-3 py-1.5 text-sm" aria-label="Next month">
              →
            </button>
          </div>
        }
      >
        {/* Weekday header */}
        <div className="grid grid-cols-7 gap-1 pb-1">
          {WEEKDAYS.map((day) => (
            <div key={day} className="px-2 py-1 text-center text-[11px] font-medium uppercase tracking-wide text-mist-faint">
              {day}
            </div>
          ))}
        </div>

        {/* Day grid */}
        <div className="grid grid-cols-7 gap-1">
          {days.map((key) => {
            const date = parseKey(key);
            const inMonth = date.getMonth() === cursor.getMonth();
            const isToday = key === today;
            const isSelected = key === selected;
            const dayTasks = tasksByDate.get(key) ?? [];
            const shown = dayTasks.slice(0, MAX_CHIPS);
            const extra = dayTasks.length - shown.length;
            return (
              <div
                key={key}
                onClick={() => setSelected(key)}
                className={`flex min-h-[92px] cursor-pointer flex-col gap-1 rounded-control border p-1.5 transition-colors ${
                  isSelected
                    ? "border-white/30 bg-white/[0.08]"
                    : "border-white/5 bg-white/[0.02] hover:bg-white/[0.05]"
                } ${inMonth ? "" : "opacity-40"}`}
                role="button"
                aria-label={`Select ${key}`}
                aria-pressed={isSelected}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center self-end rounded-full text-xs ${
                    isToday
                      ? "bg-silver-accent font-bold text-ink-900"
                      : "text-mist-secondary"
                  }`}
                >
                  {date.getDate()}
                </span>
                {shown.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    title={`${task.title} — click to ${task.completed ? "reopen" : "complete"}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelected(key);
                      actions.toggleTask(task.id);
                    }}
                    className={`w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] leading-tight transition-colors ${
                      task.completed
                        ? "bg-white/[0.04] text-mist-faint line-through"
                        : task.dueDate && task.dueDate < today
                          ? "bg-status-overdue/15 text-status-overdue hover:bg-status-overdue/25"
                          : "bg-white/[0.08] text-mist-primary hover:bg-white/[0.14]"
                    }`}
                  >
                    {task.completed ? "✓ " : ""}{task.title}
                  </button>
                ))}
                {extra > 0 && (
                  <span className="px-1.5 text-[11px] text-mist-faint">
                    +{extra} more
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Agenda for the selected day */}
      <GlassCard title="Agenda" subtitle={selectedLabel}>
        {selectedTasks.length === 0 ? (
          <p className="py-4 text-center text-sm text-mist-secondary">
            Nothing due on this day. Pick another day, or add a task with this due date.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {selectedTasks.map((task) => (
              <TaskListItem
                key={task.id}
                task={task}
                project={task.projectId ? projectById.get(task.projectId) ?? null : null}
                onToggle={actions.toggleTask}
                onDelete={actions.deleteTask}
              />
            ))}
          </ul>
        )}
      </GlassCard>
    </div>
  );
}
