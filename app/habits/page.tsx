"use client";

import { useMemo, useState, type FormEvent } from "react";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import GlassCard from "@/components/GlassCard";
import {
  dateKey,
  habitStreak,
  isHabitDoneOn,
  todayKey,
  useVelora,
  type Habit,
  type HabitFrequency,
} from "@/lib/store";

/**
 * Habits — today's check-off, current streak (store helper), and a
 * last-7-days strip per habit. Any day in the strip can be toggled.
 * Create form offers daily / weekdays; delete with confirm.
 */

const FREQUENCY_LABELS: Record<HabitFrequency, string> = {
  daily: "Daily",
  weekdays: "Weekdays",
  custom: "Custom",
};

export default function HabitsPage() {
  const { state, actions } = useVelora();
  const [name, setName] = useState("");
  const [frequency, setFrequency] = useState<HabitFrequency>("daily");

  const doneToday = state.habits.filter((h) => isHabitDoneOn(state, h.id, todayKey())).length;

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    actions.addHabit({ name: trimmed, frequency });
    setName("");
    setFrequency("daily");
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Create habit */}
      <GlassCard title="New habit" subtitle="Small steps, every day" strong>
        <form onSubmit={handleCreate} className="flex flex-col gap-3 md:flex-row md:items-center">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Habit name — e.g. Read for 20 minutes"
            aria-label="Habit name"
            className="glass-input flex-1 px-3 py-2.5 text-sm"
          />
          <label className="flex items-center gap-2 text-sm text-mist-secondary">
            Frequency
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
              className="glass-input px-2 py-2 text-sm"
              aria-label="Frequency"
            >
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays</option>
            </select>
          </label>
          <button type="submit" className="btn-silver px-5 py-2.5 text-sm" disabled={!name.trim()}>
            Add habit
          </button>
        </form>
      </GlassCard>

      <p className="px-1 text-sm text-mist-secondary">
        {state.habits.length === 0
          ? "No habits yet."
          : `${doneToday} of ${state.habits.length} done today`}
      </p>

      {/* Habit list */}
      {state.habits.length === 0 ? (
        <GlassCard>
          <div className="flex min-h-[120px] flex-col items-center justify-center text-center">
            <p className="text-sm text-mist-secondary">
              No habits yet — add your first one above and check it off today.
            </p>
          </div>
        </GlassCard>
      ) : (
        <div className="flex flex-col gap-4">
          {state.habits.map((habit) => (
            <HabitCard key={habit.id} habit={habit} />
          ))}
        </div>
      )}
    </div>
  );
}

function HabitCard({ habit }: { habit: Habit }) {
  const { state, actions } = useVelora();
  const today = todayKey();
  const streak = habitStreak(state, habit.id);
  const doneToday = isHabitDoneOn(state, habit.id, today);

  /** Last 7 days, oldest → today. */
  const last7 = useMemo(() => {
    const days: { key: string; weekday: string; dayNum: number; isToday: boolean }[] = [];
    for (let offset = -6; offset <= 0; offset++) {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      days.push({
        key: dateKey(d),
        weekday: d.toLocaleDateString("en-US", { weekday: "narrow" }),
        dayNum: d.getDate(),
        isToday: offset === 0,
      });
    }
    return days;
  }, []);

  return (
    <GlassCard>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold tracking-tight text-mist-primary" title={habit.name}>
            {habit.name}
          </h3>
          <p className="mt-0.5 text-xs text-mist-faint">
            {FREQUENCY_LABELS[habit.frequency]} · Streak: {streak} day{streak === 1 ? "" : "s"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => actions.toggleCheckIn(habit.id, today)}
          aria-pressed={doneToday}
          className={`px-4 py-2 text-sm ${doneToday ? "btn-silver" : "btn-ghost"}`}
        >
          {doneToday ? "✓ Done today" : "Check off today"}
        </button>
        <ConfirmDeleteButton
          prompt="Delete habit?"
          onConfirm={() => actions.deleteHabit(habit.id)}
        />
      </div>

      {/* Last 7 days strip */}
      <div className="mt-4 flex gap-2 border-t border-white/5 pt-4">
        {last7.map((day) => {
          const done = isHabitDoneOn(state, habit.id, day.key);
          return (
            <button
              key={day.key}
              type="button"
              onClick={() => actions.toggleCheckIn(habit.id, day.key)}
              aria-pressed={done}
              aria-label={`${habit.name} on ${day.key}: ${done ? "done" : "not done"} — click to toggle`}
              title={day.key}
              className={`flex flex-1 flex-col items-center gap-1 rounded-control border px-1 py-2 transition-colors ${
                done
                  ? "border-white/25 bg-silver-accent text-ink-900"
                  : "border-white/10 bg-white/[0.03] text-mist-secondary hover:bg-white/[0.07]"
              } ${day.isToday ? "ring-1 ring-white/40" : ""}`}
            >
              <span className={`text-[10px] font-medium uppercase ${done ? "text-ink-900/70" : "text-mist-faint"}`}>
                {day.weekday}
              </span>
              <span className="text-sm font-semibold leading-none">{day.dayNum}</span>
              <span className="text-[10px] leading-none">{done ? "✓" : "·"}</span>
            </button>
          );
        })}
      </div>
    </GlassCard>
  );
}
