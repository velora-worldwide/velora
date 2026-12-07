"use client";

import { useMemo, useState, type FormEvent } from "react";
import GlassCard from "@/components/GlassCard";
import TaskListItem from "@/components/TaskListItem";
import {
  byPriorityThenDate,
  todayKey,
  useVelora,
  type Priority,
  type Task,
} from "@/lib/store";

/**
 * Tasks — Phase 1 module 2 (see docs/productivity-hub.md).
 * Quick-add, grouping (Today / Upcoming / No date / Completed),
 * complete/reopen, delete, and a project filter. All data via lib/store.
 */

type ProjectFilter = "all" | "none" | string;

interface Group {
  key: string;
  title: string;
  subtitle: string;
  tasks: Task[];
}

function groupTasks(tasks: Task[]): Group[] {
  const today = todayKey();
  const todayGroup: Task[] = [];
  const upcoming: Task[] = [];
  const noDate: Task[] = [];
  const completed: Task[] = [];

  for (const task of tasks) {
    if (task.completed) completed.push(task);
    else if (task.dueDate === null) noDate.push(task);
    else if (task.dueDate <= today) todayGroup.push(task);
    else upcoming.push(task);
  }

  todayGroup.sort(byPriorityThenDate);
  upcoming.sort(byPriorityThenDate);
  noDate.sort(byPriorityThenDate);
  completed.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return [
    { key: "today", title: "Today", subtitle: "Due today or overdue", tasks: todayGroup },
    { key: "upcoming", title: "Upcoming", subtitle: "Due in the future", tasks: upcoming },
    { key: "nodate", title: "No date", subtitle: "Someday / whenever", tasks: noDate },
    { key: "completed", title: "Completed", subtitle: "Done — nice work", tasks: completed },
  ].filter((g) => g.tasks.length > 0);
}

export default function TasksPage() {
  const { state, actions } = useVelora();

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [projectId, setProjectId] = useState<string>("");
  const [filter, setFilter] = useState<ProjectFilter>("all");

  const projectById = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects],
  );

  const visibleTasks = useMemo(() => {
    if (filter === "all") return state.tasks;
    if (filter === "none") return state.tasks.filter((t) => t.projectId === null);
    return state.tasks.filter((t) => t.projectId === filter);
  }, [state.tasks, filter]);

  const groups = useMemo(() => groupTasks(visibleTasks), [visibleTasks]);
  const openCount = state.tasks.filter((t) => !t.completed).length;

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    actions.addTask({
      title: trimmed,
      priority,
      dueDate: dueDate || null,
      projectId: projectId || null,
    });
    setTitle("");
    setDueDate("");
    setProjectId("");
    setPriority("medium");
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Quick add */}
      <GlassCard title="Quick add" subtitle="Capture a task and keep moving" strong>
        <form onSubmit={handleAdd} className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs doing?"
              aria-label="Task title"
              className="glass-input flex-1 px-3 py-2.5 text-sm"
            />
            <button type="submit" className="btn-silver px-5 py-2.5 text-sm" disabled={!title.trim()}>
              Add task
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2 text-mist-secondary">
              Priority
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="glass-input px-2 py-1.5 text-sm capitalize"
                aria-label="Priority"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-mist-secondary">
              Due
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="glass-input px-2 py-1.5 text-sm"
                aria-label="Due date"
              />
            </label>
            <label className="flex items-center gap-2 text-mist-secondary">
              Project
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="glass-input max-w-[220px] px-2 py-1.5 text-sm"
                aria-label="Project"
              >
                <option value="">No project</option>
                {state.projects
                  .filter((p) => !p.archived)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </form>
      </GlassCard>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="text-sm text-mist-secondary">
          {openCount} open · {state.tasks.length - openCount} completed
        </p>
        <label className="flex items-center gap-2 text-sm text-mist-secondary">
          Show
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as ProjectFilter)}
            className="glass-input max-w-[240px] px-2 py-1.5 text-sm"
            aria-label="Filter by project"
          >
            <option value="all">All projects</option>
            <option value="none">No project</option>
            {state.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Groups */}
      {groups.length === 0 && (
        <GlassCard>
          <div className="flex min-h-[120px] flex-col items-center justify-center text-center">
            <p className="text-sm text-mist-secondary">
              No tasks here yet. Add your first one above.
            </p>
          </div>
        </GlassCard>
      )}

      {groups.map((group) => (
        <GlassCard
          key={group.key}
          title={group.title}
          subtitle={`${group.subtitle} · ${group.tasks.length}`}
        >
          <ul className="flex flex-col gap-2">
            {group.tasks.map((task) => (
              <TaskListItem
                key={task.id}
                task={task}
                project={task.projectId ? projectById.get(task.projectId) ?? null : null}
                onToggle={actions.toggleTask}
                onDelete={actions.deleteTask}
              />
            ))}
          </ul>
        </GlassCard>
      ))}
    </div>
  );
}
