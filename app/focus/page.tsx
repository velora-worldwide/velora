"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import GlassCard from "@/components/GlassCard";
import {
  dateKey,
  todayKey,
  useVelora,
  type FocusSession,
} from "@/lib/store";

/**
 * Focus Mode — Pomodoro-style timer (15 / 25 / 50 / custom minutes),
 * optionally linked to an open task. Timing is timestamp-based
 * (an ends-at deadline, not interval decrements) so it stays correct
 * even if the tab is throttled. On completion the session is logged
 * via the store; finishing early logs the elapsed minutes instead.
 */

type TimerStatus = "idle" | "running" | "paused" | "done";

const PRESETS = [15, 25, 50] as const;
const RING_SIZE = 264;
const RING_STROKE = 10;

function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatMinutes(total: number): string {
  if (total < 60) return `${total}m`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export default function FocusPage() {
  const { state, actions } = useVelora();

  const [preset, setPreset] = useState<number>(25);
  const [custom, setCustom] = useState("");
  const [taskId, setTaskId] = useState<string>("");
  const [status, setStatus] = useState<TimerStatus>("idle");
  const [remainingMs, setRemainingMs] = useState(25 * 60_000);

  const endsAtRef = useRef<number | null>(null);
  const startedAtRef = useRef<string | null>(null);
  const plannedMinRef = useRef(25);
  const loggedRef = useRef(false);

  const isCustom = preset === 0;
  const durationMin = isCustom
    ? Math.min(999, Math.max(0, Number.parseInt(custom, 10) || 0))
    : preset;
  const locked = status === "running" || status === "paused";

  const openTasks = useMemo(
    () => state.tasks.filter((t) => !t.completed),
    [state.tasks],
  );
  const taskById = useMemo(
    () => new Map(state.tasks.map((t) => [t.id, t])),
    [state.tasks],
  );

  /* Keep the idle display in sync with the chosen duration. */
  useEffect(() => {
    if (status === "idle") setRemainingMs(durationMin * 60_000);
  }, [durationMin, status]);

  /* Tick from the wall clock while running. */
  useEffect(() => {
    if (status !== "running") return;
    const tick = () => {
      if (endsAtRef.current === null) return;
      const left = endsAtRef.current - Date.now();
      if (left <= 0) {
        setRemainingMs(0);
        completeSession();
      } else {
        setRemainingMs(left);
      }
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  function completeSession() {
    if (!loggedRef.current) {
      loggedRef.current = true;
      actions.addFocusSession({
        taskId: taskId || null,
        minutes: plannedMinRef.current,
        completed: true,
        startedAt: startedAtRef.current ?? undefined,
      });
    }
    endsAtRef.current = null;
    setStatus("done");
  }

  function start() {
    if (status === "paused") {
      endsAtRef.current = Date.now() + remainingMs;
      setStatus("running");
      return;
    }
    // Fresh session (from idle or done).
    if (durationMin <= 0) return;
    plannedMinRef.current = durationMin;
    startedAtRef.current = new Date().toISOString();
    loggedRef.current = false;
    endsAtRef.current = Date.now() + durationMin * 60_000;
    setRemainingMs(durationMin * 60_000);
    setStatus("running");
  }

  function pause() {
    if (endsAtRef.current !== null) {
      setRemainingMs(Math.max(0, endsAtRef.current - Date.now()));
    }
    endsAtRef.current = null;
    setStatus("paused");
  }

  function reset() {
    endsAtRef.current = null;
    loggedRef.current = false;
    startedAtRef.current = null;
    setStatus("idle");
    setRemainingMs(durationMin * 60_000);
  }

  function finishEarly() {
    const plannedMs = plannedMinRef.current * 60_000;
    const elapsedMin = Math.round((plannedMs - remainingMs) / 60_000);
    if (!loggedRef.current && elapsedMin >= 1) {
      loggedRef.current = true;
      actions.addFocusSession({
        taskId: taskId || null,
        minutes: elapsedMin,
        completed: false,
        startedAt: startedAtRef.current ?? undefined,
      });
    }
    endsAtRef.current = null;
    setStatus("done");
  }

  /* Ring progress: fraction of the planned session remaining. */
  const plannedMs = (status === "idle" ? durationMin : plannedMinRef.current) * 60_000;
  const fractionLeft = plannedMs > 0 ? Math.min(1, Math.max(0, remainingMs / plannedMs)) : 0;
  const radius = (RING_SIZE - RING_STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - fractionLeft);

  /* History + today's total */
  const history = useMemo(
    () =>
      [...state.focusSessions].sort((a, b) =>
        a.startedAt < b.startedAt ? 1 : -1,
      ),
    [state.focusSessions],
  );
  const todayTotal = useMemo(
    () =>
      state.focusSessions
        .filter((s) => dateKey(new Date(s.startedAt)) === todayKey())
        .reduce((sum, s) => sum + s.minutes, 0),
    [state.focusSessions],
  );

  const statusLabel =
    status === "running"
      ? "Focusing…"
      : status === "paused"
        ? "Paused"
        : status === "done"
          ? "Session logged"
          : "Ready when you are";

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        {/* Timer */}
        <GlassCard strong className="flex flex-col items-center py-8">
          {/* Duration picker */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {PRESETS.map((min) => (
              <button
                key={min}
                type="button"
                disabled={locked}
                onClick={() => setPreset(min)}
                aria-pressed={!isCustom && preset === min}
                className={`px-4 py-2 text-sm ${!isCustom && preset === min ? "btn-silver" : "btn-ghost"} disabled:opacity-40`}
              >
                {min} min
              </button>
            ))}
            <button
              type="button"
              disabled={locked}
              onClick={() => setPreset(0)}
              aria-pressed={isCustom}
              className={`px-4 py-2 text-sm ${isCustom ? "btn-silver" : "btn-ghost"} disabled:opacity-40`}
            >
              Custom
            </button>
            {isCustom && (
              <span className="flex items-center gap-2 text-sm text-mist-secondary">
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  disabled={locked}
                  placeholder="Minutes"
                  aria-label="Custom minutes"
                  className="glass-input w-24 px-3 py-2 text-sm"
                />
                min
              </span>
            )}
          </div>

          {/* Task link */}
          <label className="mt-5 flex items-center gap-2 text-sm text-mist-secondary">
            Focus on
            <select
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
              disabled={locked}
              className="glass-input max-w-[260px] px-2 py-2 text-sm"
              aria-label="Link a task (optional)"
            >
              <option value="">No task — just focus</option>
              {openTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>

          {/* Countdown ring */}
          <div
            className="relative mt-8 inline-flex items-center justify-center"
            style={{ width: RING_SIZE, height: RING_SIZE }}
            role="timer"
            aria-label={`${formatClock(remainingMs)} remaining`}
          >
            <svg width={RING_SIZE} height={RING_SIZE} className="-rotate-90">
              <defs>
                <linearGradient id="velora-focus-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#e5e5e5" />
                  <stop offset="100%" stopColor="#8e8e93" />
                </linearGradient>
              </defs>
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth={RING_STROKE}
              />
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={radius}
                fill="none"
                stroke="url(#velora-focus-ring)"
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-6xl font-semibold tabular-nums tracking-tight text-mist-primary">
                {formatClock(remainingMs)}
              </span>
              <span className="mt-2 text-sm text-mist-secondary">{statusLabel}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {status === "running" ? (
              <button type="button" onClick={pause} className="btn-silver px-6 py-2.5 text-sm">
                Pause
              </button>
            ) : (
              <button
                type="button"
                onClick={start}
                disabled={status === "idle" && durationMin <= 0}
                className="btn-silver px-6 py-2.5 text-sm"
              >
                {status === "paused" ? "Resume" : status === "done" ? "Start again" : "Start focus"}
              </button>
            )}
            {(status === "running" || status === "paused") && (
              <button type="button" onClick={finishEarly} className="btn-ghost px-5 py-2.5 text-sm">
                Finish now
              </button>
            )}
            {status !== "idle" && (
              <button type="button" onClick={reset} className="btn-ghost px-5 py-2.5 text-sm">
                Reset
              </button>
            )}
          </div>
          {status === "done" && (
            <p className="mt-4 text-sm text-mist-secondary">
              Nice work — the session is in your history. Reset or start again when ready.
            </p>
          )}
        </GlassCard>

        {/* Today + history */}
        <div className="flex flex-col gap-6">
          <GlassCard title="Focus today" subtitle="Total time in the zone">
            <p className="text-4xl font-semibold tracking-tight text-mist-primary">
              {formatMinutes(todayTotal)}
            </p>
            <p className="mt-1 text-sm text-mist-secondary">
              across {history.filter((s) => dateKey(new Date(s.startedAt)) === todayKey()).length} session(s) today
            </p>
          </GlassCard>

          <GlassCard title="Session history" subtitle="Most recent first">
            {history.length === 0 ? (
              <p className="py-2 text-sm text-mist-secondary">
                No focus sessions yet — your first one will show up here.
              </p>
            ) : (
              <ul className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
                {history.map((session) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    taskTitle={session.taskId ? taskById.get(session.taskId)?.title : undefined}
                  />
                ))}
              </ul>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
}

function SessionRow({
  session,
  taskTitle,
}: {
  session: FocusSession;
  taskTitle?: string;
}) {
  const when = new Date(session.startedAt);
  const dateLabel = when.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  const timeLabel = when.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <li className="flex items-center gap-3 rounded-control border border-white/5 bg-white/[0.03] px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-mist-primary" title={taskTitle ?? "No task linked"}>
          {taskTitle ?? "Free focus"}
        </p>
        <p className="text-xs text-mist-faint">
          {dateLabel} · {timeLabel}
        </p>
      </div>
      <span
        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
          session.completed
            ? "border-status-done/40 bg-status-done/10 text-status-done"
            : "border-white/15 bg-white/5 text-mist-secondary"
        }`}
      >
        {session.completed ? "Completed" : "Ended early"}
      </span>
      <span className="w-12 flex-none text-right text-sm font-medium tabular-nums text-mist-primary">
        {session.minutes}m
      </span>
    </li>
  );
}
