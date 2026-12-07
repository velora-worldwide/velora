"use client";

import { dueLabel, type Project, type Task } from "@/lib/store";

const PRIORITY_STYLES: Record<Task["priority"], string> = {
  high: "border-status-overdue/40 bg-status-overdue/10 text-status-overdue",
  medium: "border-status-soon/40 bg-status-soon/10 text-status-soon",
  low: "border-white/15 bg-white/5 text-mist-secondary",
};

const DUE_TONE_STYLES: Record<string, string> = {
  overdue: "text-status-overdue",
  today: "text-status-soon",
  soon: "text-mist-secondary",
  future: "text-mist-secondary",
  none: "text-mist-faint",
};

interface TaskListItemProps {
  task: Task;
  project?: Project | null;
  onToggle: (id: string) => void;
  onDelete?: (id: string) => void;
}

/** One task row: checkbox, title, priority badge, due label, project chip. */
export default function TaskListItem({ task, project, onToggle, onDelete }: TaskListItemProps) {
  const due = dueLabel(task);

  return (
    <li
      className={`group flex items-center gap-3 rounded-control border border-white/5 bg-white/[0.03] px-3 py-2.5 transition-colors hover:bg-white/[0.06] ${
        task.completed ? "opacity-55" : ""
      }`}
    >
      <input
        type="checkbox"
        className="velora-check"
        checked={task.completed}
        onChange={() => onToggle(task.id)}
        aria-label={task.completed ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
      />
      <span
        className={`min-w-0 flex-1 truncate text-sm ${
          task.completed ? "text-mist-secondary line-through" : "text-mist-primary"
        }`}
        title={task.title}
      >
        {task.title}
      </span>

      {project && (
        <span className="hidden items-center gap-1.5 text-xs text-mist-secondary sm:flex">
          <span
            className="h-2 w-2 flex-none rounded-full"
            style={{ backgroundColor: project.color }}
            aria-hidden
          />
          <span className="max-w-[120px] truncate">{project.name}</span>
        </span>
      )}

      <span
        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${PRIORITY_STYLES[task.priority]}`}
      >
        {task.priority}
      </span>

      <span className={`w-[104px] flex-none text-right text-xs ${DUE_TONE_STYLES[due.tone]}`}>
        {due.text}
      </span>

      {onDelete && (
        <button
          type="button"
          onClick={() => onDelete(task.id)}
          aria-label={`Delete "${task.title}"`}
          className="flex-none rounded-md px-1.5 text-base leading-none text-mist-faint opacity-0 transition-opacity hover:text-status-overdue group-hover:opacity-100"
        >
          ×
        </button>
      )}
    </li>
  );
}
