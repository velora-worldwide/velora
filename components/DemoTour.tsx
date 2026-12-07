"use client";

import { useMemo } from "react";
import GlassCard from "@/components/GlassCard";
import { useSession } from "@/lib/auth";
import { getDemoSeedIds, todayKey, useVelora } from "@/lib/store";

/**
 * Demo tour — demo sessions only. Four steps that check themselves off
 * from REAL state changes (compared against the original sample-data ids),
 * so visitors learn VELORA by actually using it.
 */
export default function DemoTour() {
  const session = useSession();
  const { state, actions } = useVelora();

  const steps = useMemo(() => {
    if (!session || session.kind !== "demo") return null;
    const seed = getDemoSeedIds();
    const today = todayKey();

    const addedTask = state.tasks.some((t) => !seed.taskIds.has(t.id));
    const completedTask = state.tasks.some(
      (t) =>
        t.completed &&
        (seed.incompleteTaskIds.has(t.id) || !seed.taskIds.has(t.id)),
    );
    const checkedHabitToday = state.checkIns.some(
      (c) => c.date === today && c.done && !seed.checkInIds.has(c.id),
    );
    const loggedFocus = state.focusSessions.some(
      (s) => !seed.focusSessionIds.has(s.id),
    );

    return [
      {
        label: "Add a new task",
        hint: "Use quick-add on the Tasks page — or the button in Today's Tasks.",
        done: addedTask,
      },
      {
        label: "Complete a task",
        hint: "Tick any task's checkbox when it's done.",
        done: completedTask,
      },
      {
        label: "Check off a habit for today",
        hint: "Use the Habits Today card below.",
        done: checkedHabitToday,
      },
      {
        label: "Log a focus session",
        hint: "Focus Mode is coming soon — log a sample session right here.",
        done: loggedFocus,
        action: loggedFocus
          ? undefined
          : () => actions.addFocusSession({ minutes: 25, completed: true }),
      },
    ];
  }, [session, state, actions]);

  if (!steps) return null;
  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;

  return (
    <GlassCard
      title="Demo tour"
      subtitle={
        allDone
          ? "Tour complete"
          : `${doneCount} of ${steps.length} steps — try each feature once`
      }
      strong
    >
      <ul className="flex flex-col gap-3">
        {steps.map((step) => (
          <li key={step.label} className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border text-[11px] ${
                step.done
                  ? "border-transparent bg-silver-accent font-bold text-ink-900"
                  : "border-white/25 text-mist-faint"
              }`}
              aria-hidden
            >
              {step.done ? "✓" : ""}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={`text-sm font-medium ${
                  step.done ? "text-mist-secondary line-through" : "text-mist-primary"
                }`}
              >
                {step.label}
              </p>
              {!step.done && (
                <p className="text-xs text-mist-secondary">{step.hint}</p>
              )}
            </div>
            {!step.done && step.action && (
              <button
                type="button"
                onClick={step.action}
                className="btn-ghost flex-none px-3 py-1.5 text-xs"
              >
                Log a 25-min session
              </button>
            )}
          </li>
        ))}
      </ul>
      {allDone && (
        <p className="mt-4 rounded-control border border-[#7fae8d]/40 bg-[#7fae8d]/10 px-3 py-2 text-sm text-[#b5d3bc]">
          Tour complete — create your free account to start for real. Your
          own workspace begins completely empty, ready for your real work.
        </p>
      )}
    </GlassCard>
  );
}
