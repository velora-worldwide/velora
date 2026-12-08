"use client";

import { useState, type FormEvent } from "react";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import GlassCard from "@/components/GlassCard";
import ProgressRing from "@/components/ProgressRing";
import {
  goalProgress,
  parseKey,
  useVelora,
  type Goal,
} from "@/lib/store";

/**
 * Goals — goal cards with progress rings from milestone completion,
 * create-goal form, and an expandable milestone checklist per goal
 * (add / check / delete milestones, delete goal with confirm).
 */

export default function GoalsPage() {
  const { state, actions } = useVelora();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetDate, setTargetDate] = useState("");

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    actions.addGoal({
      title: trimmed,
      description: description.trim(),
      targetDate: targetDate || null,
    });
    setTitle("");
    setDescription("");
    setTargetDate("");
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Create goal */}
      <GlassCard title="New goal" subtitle="Break it into milestones and watch the ring fill" strong>
        <form onSubmit={handleCreate} className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Goal title"
              aria-label="Goal title"
              className="glass-input flex-1 px-3 py-2.5 text-sm"
            />
            <button type="submit" className="btn-silver px-5 py-2.5 text-sm" disabled={!title.trim()}>
              Create goal
            </button>
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional)"
              aria-label="Goal description"
              className="glass-input flex-1 px-3 py-2.5 text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-mist-secondary">
              Target
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="glass-input px-2 py-1.5 text-sm"
                aria-label="Target date"
              />
            </label>
          </div>
        </form>
      </GlassCard>

      {/* Goal cards */}
      {state.goals.length === 0 ? (
        <GlassCard>
          <div className="flex min-h-[120px] flex-col items-center justify-center text-center">
            <p className="text-sm text-mist-secondary">
              No goals yet — create your first one above and break it into milestones.
            </p>
          </div>
        </GlassCard>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {state.goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} />
          ))}
        </div>
      )}
    </div>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  const { actions } = useVelora();
  const [expanded, setExpanded] = useState(false);
  const [milestoneTitle, setMilestoneTitle] = useState("");

  const progress = goalProgress(goal);
  const targetLabel = goal.targetDate
    ? parseKey(goal.targetDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  function handleAddMilestone(e: FormEvent) {
    e.preventDefault();
    const trimmed = milestoneTitle.trim();
    if (!trimmed) return;
    actions.addMilestone(goal.id, trimmed);
    setMilestoneTitle("");
  }

  return (
    <GlassCard>
      <div className="flex items-start gap-4">
        <ProgressRing value={progress.percent} size={64} label={`${goal.title}: ${progress.percent}% complete`} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold tracking-tight text-mist-primary" title={goal.title}>
            {goal.title}
          </h3>
          {goal.description && (
            <p className="mt-0.5 line-clamp-2 text-sm text-mist-secondary">{goal.description}</p>
          )}
          <p className="mt-1 text-xs text-mist-faint">
            {progress.done} of {progress.total} milestones
            {targetLabel ? ` · Target ${targetLabel}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-white/5 pt-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="btn-ghost px-3 py-1.5 text-xs"
          aria-expanded={expanded}
        >
          {expanded ? "Hide milestones" : `Milestones (${goal.milestones.length})`}
        </button>
        <ConfirmDeleteButton
          prompt="Delete goal?"
          onConfirm={() => actions.deleteGoal(goal.id)}
        />
      </div>

      {expanded && (
        <div className="mt-4 flex flex-col gap-3">
          {goal.milestones.length === 0 ? (
            <p className="text-sm text-mist-secondary">
              No milestones yet — add the first step below.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {goal.milestones.map((milestone) => (
                <li
                  key={milestone.id}
                  className="group flex items-center gap-3 rounded-control border border-white/5 bg-white/[0.03] px-3 py-2.5"
                >
                  <input
                    type="checkbox"
                    className="velora-check"
                    checked={milestone.done}
                    onChange={() => actions.toggleMilestone(goal.id, milestone.id)}
                    aria-label={milestone.done ? `Reopen milestone "${milestone.title}"` : `Complete milestone "${milestone.title}"`}
                  />
                  <span
                    className={`min-w-0 flex-1 truncate text-sm ${
                      milestone.done
                        ? "text-mist-secondary line-through"
                        : "text-mist-primary"
                    }`}
                    title={milestone.title}
                  >
                    {milestone.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => actions.deleteMilestone(goal.id, milestone.id)}
                    aria-label={`Delete milestone "${milestone.title}"`}
                    className="flex-none rounded-md px-1.5 text-base leading-none text-mist-faint opacity-0 transition-opacity hover:text-status-overdue group-hover:opacity-100"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={handleAddMilestone} className="flex gap-2">
            <input
              type="text"
              value={milestoneTitle}
              onChange={(e) => setMilestoneTitle(e.target.value)}
              placeholder="Add a milestone…"
              aria-label={`New milestone for "${goal.title}"`}
              className="glass-input flex-1 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="btn-ghost px-4 py-2 text-sm"
              disabled={!milestoneTitle.trim()}
            >
              Add
            </button>
          </form>
        </div>
      )}
    </GlassCard>
  );
}
