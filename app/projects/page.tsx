"use client";

import { useMemo, useState, type FormEvent } from "react";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import GlassCard from "@/components/GlassCard";
import TaskListItem from "@/components/TaskListItem";
import {
  PROJECT_COLORS,
  byPriorityThenDate,
  projectProgress,
  useVelora,
  type Priority,
  type Project,
} from "@/lib/store";

/**
 * Projects — grid of glass cards with progress from task completion,
 * create form, archive/unarchive, delete (with confirm), and an
 * in-page detail view listing the project's tasks with the same
 * interactions as the Tasks page.
 */

export default function ProjectsPage() {
  const { state, actions } = useVelora();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = selectedId
    ? (state.projects.find((p) => p.id === selectedId) ?? null)
    : null;

  if (selected) {
    return (
      <ProjectDetail
        project={selected}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  return (
    <ProjectGrid onOpen={(p) => setSelectedId(p.id)} />
  );
}

/* ---------------------------------------------------------------- grid */

function ProjectGrid({ onOpen }: { onOpen: (project: Project) => void }) {
  const { state, actions } = useVelora();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<string>(PROJECT_COLORS[0]);
  const [showArchived, setShowArchived] = useState(false);

  const visible = useMemo(
    () => state.projects.filter((p) => showArchived || !p.archived),
    [state.projects, showArchived],
  );
  const archivedCount = state.projects.filter((p) => p.archived).length;

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    actions.addProject({ name: trimmed, description: description.trim(), color });
    setName("");
    setDescription("");
    setColor(PROJECT_COLORS[0]);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Create project */}
      <GlassCard title="New project" subtitle="Group related tasks and track progress" strong>
        <form onSubmit={handleCreate} className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Project name"
              aria-label="Project name"
              className="glass-input flex-1 px-3 py-2.5 text-sm"
            />
            <button type="submit" className="btn-silver px-5 py-2.5 text-sm" disabled={!name.trim()}>
              Create project
            </button>
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            aria-label="Project description"
            className="glass-input px-3 py-2.5 text-sm"
          />
          <div className="flex items-center gap-2">
            <span className="text-sm text-mist-secondary">Color</span>
            {PROJECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Use color ${c}`}
                aria-pressed={color === c}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${
                  color === c ? "scale-110 border-white" : "border-white/20 hover:scale-105"
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </form>
      </GlassCard>

      {/* Filter bar */}
      <div className="flex items-center justify-between px-1">
        <p className="text-sm text-mist-secondary">
          {visible.length} project{visible.length === 1 ? "" : "s"}
          {archivedCount > 0 && !showArchived ? ` · ${archivedCount} archived hidden` : ""}
        </p>
        {archivedCount > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-mist-secondary">
            <input
              type="checkbox"
              className="velora-check"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            Show archived
          </label>
        )}
      </div>

      {/* Grid */}
      {visible.length === 0 ? (
        <GlassCard>
          <div className="flex min-h-[120px] flex-col items-center justify-center text-center">
            <p className="text-sm text-mist-secondary">
              No projects yet — create your first one above and start grouping tasks.
            </p>
          </div>
        </GlassCard>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((project) => {
            const progress = projectProgress(state, project.id);
            const open = state.tasks.filter(
              (t) => t.projectId === project.id && !t.completed,
            ).length;
            return (
              <GlassCard key={project.id} className={project.archived ? "opacity-60" : ""}>
                <button
                  type="button"
                  onClick={() => onOpen(project)}
                  className="block w-full text-left"
                  aria-label={`Open project "${project.name}"`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 flex-none rounded-full"
                      style={{ backgroundColor: project.color }}
                      aria-hidden
                    />
                    <h3 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight text-mist-primary">
                      {project.name}
                    </h3>
                    {project.archived && (
                      <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-mist-secondary">
                        Archived
                      </span>
                    )}
                  </div>
                  <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm text-mist-secondary">
                    {project.description || "No description."}
                  </p>
                  <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"
                    role="img"
                    aria-label={`${progress.percent}% complete`}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${progress.percent}%`, backgroundColor: project.color }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-mist-secondary">
                    {progress.done} of {progress.total} tasks done · {open} open
                  </p>
                </button>
                <div className="mt-4 flex items-center gap-2 border-t border-white/5 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      actions.updateProject(project.id, { archived: !project.archived })
                    }
                    className="btn-ghost px-3 py-1.5 text-xs"
                  >
                    {project.archived ? "Unarchive" : "Archive"}
                  </button>
                  <ConfirmDeleteButton
                    prompt="Delete project?"
                    onConfirm={() => actions.deleteProject(project.id)}
                  />
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- detail */

function ProjectDetail({
  project,
  onBack,
}: {
  project: Project;
  onBack: () => void;
}) {
  const { state, actions } = useVelora();
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");

  const tasks = useMemo(
    () =>
      state.tasks
        .filter((t) => t.projectId === project.id)
        .sort(byPriorityThenDate),
    [state.tasks, project.id],
  );
  const open = tasks.filter((t) => !t.completed);
  const done = tasks.filter((t) => t.completed);
  const progress = projectProgress(state, project.id);

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    actions.addTask({
      title: trimmed,
      priority,
      dueDate: dueDate || null,
      projectId: project.id,
    });
    setTitle("");
    setDueDate("");
    setPriority("medium");
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="btn-ghost px-3 py-1.5 text-sm"
        >
          ← All projects
        </button>
      </div>

      <GlassCard strong>
        <div className="flex items-center gap-3">
          <span
            className="h-4 w-4 flex-none rounded-full"
            style={{ backgroundColor: project.color }}
            aria-hidden
          />
          <h2 className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-mist-primary">
            {project.name}
          </h2>
          {project.archived && (
            <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-mist-secondary">
              Archived
            </span>
          )}
        </div>
        {project.description && (
          <p className="mt-2 text-sm text-mist-secondary">{project.description}</p>
        )}
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{ width: `${progress.percent}%`, backgroundColor: project.color }}
          />
        </div>
        <p className="mt-2 text-xs text-mist-secondary">
          {progress.done} of {progress.total} tasks done · {progress.percent}% complete
        </p>
      </GlassCard>

      {/* Add a task to this project */}
      <GlassCard title="Add a task" subtitle={`New tasks land in ${project.name}`}>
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
          </div>
        </form>
      </GlassCard>

      {/* Project tasks */}
      {tasks.length === 0 ? (
        <GlassCard>
          <div className="flex min-h-[120px] flex-col items-center justify-center text-center">
            <p className="text-sm text-mist-secondary">
              No tasks in this project yet — add your first one above.
            </p>
          </div>
        </GlassCard>
      ) : (
        <>
          {open.length > 0 && (
            <GlassCard title="Open" subtitle={`${open.length} to go`}>
              <ul className="flex flex-col gap-2">
                {open.map((task) => (
                  <TaskListItem
                    key={task.id}
                    task={task}
                    onToggle={actions.toggleTask}
                    onDelete={actions.deleteTask}
                  />
                ))}
              </ul>
            </GlassCard>
          )}
          {done.length > 0 && (
            <GlassCard title="Completed" subtitle={`${done.length} done`}>
              <ul className="flex flex-col gap-2">
                {done.map((task) => (
                  <TaskListItem
                    key={task.id}
                    task={task}
                    onToggle={actions.toggleTask}
                    onDelete={actions.deleteTask}
                  />
                ))}
              </ul>
            </GlassCard>
          )}
        </>
      )}
    </div>
  );
}
