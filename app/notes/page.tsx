"use client";

import { useMemo, useState } from "react";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import GlassCard from "@/components/GlassCard";
import { useVelora, type Note } from "@/lib/store";

/**
 * Notes — Phase 1 module (see docs/productivity-hub.md).
 * Card grid (pinned first, then most recently updated), title/body
 * search, and an in-page editor that saves as you type. All data via
 * lib/store — demo notes are local, account notes sync to Supabase.
 */

function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return a.updatedAt < b.updatedAt ? 1 : -1;
  });
}

function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function dateTimeLabel(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** First ~3 lines of the body, for card previews. */
function previewOf(note: Note): string {
  return note.body.split("\n").slice(0, 3).join("\n").trim();
}

function PinnedBadge() {
  return (
    <span className="flex-none rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-mist-secondary">
      Pinned
    </span>
  );
}

export default function NotesPage() {
  const { state, actions } = useVelora();
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const visible = useMemo(() => {
    const sorted = sortNotes(state.notes);
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q),
    );
  }, [state.notes, query]);

  const editingNote = editingId
    ? (state.notes.find((n) => n.id === editingId) ?? null)
    : null;

  function handleNew() {
    const note = actions.addNote();
    setEditingId(note.id);
  }

  if (editingNote) {
    return (
      <NoteEditor
        key={editingNote.id}
        note={editingNote}
        onBack={() => setEditingId(null)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header: count, search, new note */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="text-sm text-mist-secondary">
          {state.notes.length} note{state.notes.length === 1 ? "" : "s"}
          {state.notes.some((n) => n.pinned) &&
            ` · ${state.notes.filter((n) => n.pinned).length} pinned`}
        </p>
        <div className="flex items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes…"
            aria-label="Search notes"
            className="glass-input w-52 px-3 py-2 text-sm"
          />
          <button type="button" onClick={handleNew} className="btn-silver px-4 py-2 text-sm">
            New note
          </button>
        </div>
      </div>

      {/* Empty states */}
      {state.notes.length === 0 && (
        <GlassCard>
          <div className="flex min-h-[140px] flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm text-mist-secondary">
              No notes yet — write your first one.
            </p>
            <button type="button" onClick={handleNew} className="btn-ghost px-4 py-2 text-sm">
              Write a note
            </button>
          </div>
        </GlassCard>
      )}

      {state.notes.length > 0 && visible.length === 0 && (
        <GlassCard>
          <div className="flex min-h-[120px] flex-col items-center justify-center text-center">
            <p className="text-sm text-mist-secondary">
              No notes match “{query.trim()}”.
            </p>
          </div>
        </GlassCard>
      )}

      {/* Grid */}
      {visible.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((note) => (
            <article
              key={note.id}
              className="glass-panel flex flex-col p-4 transition-colors hover:border-white/20"
            >
              <button
                type="button"
                onClick={() => setEditingId(note.id)}
                className="flex flex-1 flex-col text-left"
                aria-label={`Open note "${note.title || "Untitled"}"`}
              >
                <span className="mb-1.5 flex items-start justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-mist-primary">
                    {note.title || "Untitled"}
                  </span>
                  {note.pinned && <PinnedBadge />}
                </span>
                {previewOf(note) ? (
                  <span className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-mist-secondary">
                    {previewOf(note)}
                  </span>
                ) : (
                  <span className="text-sm text-mist-faint">No text yet — click to write.</span>
                )}
              </button>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/5 pt-3">
                <span className="text-xs text-mist-faint">{dateLabel(note.updatedAt)}</span>
                <span className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => actions.togglePinNote(note.id)}
                    aria-label={note.pinned ? "Unpin note" : "Pin note"}
                    className="rounded-control border border-white/10 px-3 py-1.5 text-xs text-mist-secondary transition-colors hover:bg-white/5 hover:text-mist-primary"
                  >
                    {note.pinned ? "Unpin" : "Pin"}
                  </button>
                  <ConfirmDeleteButton
                    label="Delete"
                    prompt="Delete note?"
                    onConfirm={() => actions.deleteNote(note.id)}
                  />
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ editor */

function NoteEditor({ note, onBack }: { note: Note; onBack: () => void }) {
  const { actions } = useVelora();
  // Local drafts keep typing smooth; every change also writes through to
  // the store immediately (save-as-you-type), and blur re-syncs the draft
  // so no text can be lost.
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);

  function handleTitle(value: string) {
    setTitle(value);
    actions.updateNote(note.id, { title: value });
  }

  function handleBody(value: string) {
    setBody(value);
    actions.updateNote(note.id, { body: value });
  }

  function syncDraft() {
    actions.updateNote(note.id, { title, body });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <button type="button" onClick={onBack} className="btn-ghost px-4 py-2 text-sm">
          ← Back to notes
        </button>
        <div className="flex items-center gap-3">
          <span className="text-xs text-mist-faint">
            Updated {dateTimeLabel(note.updatedAt)}
          </span>
          <button
            type="button"
            onClick={() => actions.togglePinNote(note.id)}
            className={`rounded-control border px-3 py-1.5 text-xs transition-colors ${
              note.pinned
                ? "border-white/25 bg-white/10 font-medium text-mist-primary"
                : "border-white/10 text-mist-secondary hover:bg-white/5 hover:text-mist-primary"
            }`}
          >
            {note.pinned ? "Pinned" : "Pin note"}
          </button>
          {note.pinned && <PinnedBadge />}
        </div>
      </div>

      <GlassCard strong>
        <input
          type="text"
          value={title}
          onChange={(e) => handleTitle(e.target.value)}
          onBlur={syncDraft}
          placeholder="Note title"
          aria-label="Note title"
          className="glass-input w-full px-3 py-2.5 text-lg font-semibold"
        />
        <textarea
          value={body}
          onChange={(e) => handleBody(e.target.value)}
          onBlur={syncDraft}
          placeholder="Start writing…"
          aria-label="Note body"
          rows={16}
          className="glass-input mt-3 w-full resize-y px-3 py-3 text-sm leading-relaxed"
        />
        <p className="mt-3 text-xs text-mist-faint">
          Saves automatically as you type.
        </p>
      </GlassCard>
    </div>
  );
}
