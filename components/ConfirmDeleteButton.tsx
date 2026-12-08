"use client";

import { useState } from "react";

interface ConfirmDeleteButtonProps {
  /** Idle-state button text. */
  label?: string;
  /** Question shown in the confirming state. */
  prompt?: string;
  onConfirm: () => void;
  className?: string;
}

/**
 * Two-step delete button: first click asks "Delete?" inline, second
 * click confirms. Avoids window.confirm and accidental deletes.
 */
export default function ConfirmDeleteButton({
  label = "Delete",
  prompt = "Delete?",
  onConfirm,
  className = "",
}: ConfirmDeleteButtonProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={`rounded-control border border-white/10 px-3 py-1.5 text-xs text-mist-secondary transition-colors hover:border-status-overdue/40 hover:text-status-overdue ${className}`}
      >
        {label}
      </button>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="text-xs text-status-overdue">{prompt}</span>
      <button
        type="button"
        onClick={onConfirm}
        className="rounded-control border border-status-overdue/50 bg-status-overdue/15 px-3 py-1.5 text-xs font-medium text-status-overdue transition-colors hover:bg-status-overdue/25"
      >
        Yes, delete
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="rounded-control border border-white/10 px-3 py-1.5 text-xs text-mist-secondary transition-colors hover:bg-white/5"
      >
        Cancel
      </button>
    </span>
  );
}
