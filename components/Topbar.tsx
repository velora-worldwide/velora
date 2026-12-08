"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { exitDemo, signOut, useCurrentAccount, useSession } from "@/lib/auth";
import { useVelora } from "@/lib/store";

const TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/tasks": "Tasks",
  "/notes": "Notes",
  "/projects": "Projects",
  "/calendar": "Calendar",
  "/goals": "Goals",
  "/habits": "Habits",
  "/focus": "Focus Mode",
  "/team": "Team",
  "/settings": "Settings",
};

function titleForPath(pathname: string): string {
  if (pathname === "/") return TITLES["/"];
  const match = Object.keys(TITLES)
    .filter((key) => key !== "/")
    .find((key) => pathname.startsWith(key));
  return match ? TITLES[match] : "VELORA";
}

interface SearchResult {
  id: string;
  label: string;
  href: string;
}

interface SearchGroup {
  type: string;
  results: SearchResult[];
}

const MAX_RESULTS = 8;

export default function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const account = useCurrentAccount();
  const { state } = useVelora();
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const isDemo = session?.kind === "demo";
  const displayName = isDemo ? "Demo workspace" : (account?.name ?? "");
  const initial = isDemo ? "D" : (account?.name?.trim().charAt(0).toUpperCase() ?? "V");

  /* ---------------------------------------------------------- search */
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const groups = useMemo<SearchGroup[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const matches = (text: string) => text.toLowerCase().includes(q);
    const all: SearchGroup[] = [
      {
        type: "Tasks",
        results: state.tasks
          .filter((t) => matches(t.title))
          .map((t) => ({ id: t.id, label: t.title, href: "/tasks" })),
      },
      {
        type: "Notes",
        results: state.notes
          .filter((n) => matches(n.title) || matches(n.body))
          .map((n) => ({ id: n.id, label: n.title || "Untitled note", href: "/notes" })),
      },
      {
        type: "Projects",
        results: state.projects
          .filter((p) => matches(p.name))
          .map((p) => ({ id: p.id, label: p.name, href: "/projects" })),
      },
      {
        type: "Goals",
        results: state.goals
          .filter((g) => matches(g.title))
          .map((g) => ({ id: g.id, label: g.title, href: "/goals" })),
      },
      {
        type: "Habits",
        results: state.habits
          .filter((h) => matches(h.name))
          .map((h) => ({ id: h.id, label: h.name, href: "/habits" })),
      },
    ];
    // Cap the total across groups, keeping group order.
    let remaining = MAX_RESULTS;
    return all
      .map((group) => {
        const results = group.results.slice(0, Math.max(0, remaining));
        remaining -= results.length;
        return { ...group, results };
      })
      .filter((group) => group.results.length > 0);
  }, [query, state]);

  const hasResults = groups.length > 0;
  const showDropdown = searchOpen && query.trim().length > 0;

  /* Close the dropdown when the route changes. */
  useEffect(() => {
    setSearchOpen(false);
    setQuery("");
  }, [pathname]);

  function goTo(result: SearchResult) {
    setSearchOpen(false);
    setQuery("");
    router.push(result.href);
  }

  return (
    <header className="glass-panel mb-6 flex items-center justify-between gap-4 px-5 py-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-mist-primary">
          {titleForPath(pathname)}
        </h1>
        <p className="text-sm text-mist-secondary">{today}</p>
      </div>

      <div className="flex items-center gap-4">
        {/* Global search across tasks, notes, projects, goals, habits. */}
        <div ref={searchRef} className="relative hidden md:block">
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={(e) => {
              // Close unless focus moved inside the dropdown.
              if (!searchRef.current?.contains(e.relatedTarget as Node)) {
                setSearchOpen(false);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearchOpen(false);
                setQuery("");
              }
            }}
            placeholder="Search…"
            aria-label="Search tasks, notes, projects, goals and habits"
            className="glass-input w-52 px-3 py-2 text-sm"
          />
          {showDropdown && (
            <div className="glass-panel-strong absolute right-0 top-full z-50 mt-2 max-h-[70vh] w-72 overflow-y-auto p-2">
              {!hasResults && (
                <p className="px-2 py-3 text-sm text-mist-secondary">
                  No matches for “{query.trim()}”.
                </p>
              )}
              {groups.map((group) => (
                <div key={group.type} className="mb-1 last:mb-0">
                  <p className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-mist-faint">
                    {group.type}
                  </p>
                  {group.results.map((result) => (
                    <button
                      key={`${group.type}-${result.id}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        goTo(result);
                      }}
                      className="block w-full truncate rounded-control px-2 py-1.5 text-left text-sm text-mist-primary transition-colors hover:bg-white/[0.07]"
                      title={result.label}
                    >
                      {result.label}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        {displayName && (
          <span className="hidden max-w-[10rem] truncate text-sm text-mist-secondary sm:block">
            {displayName}
          </span>
        )}
        <div
          className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-silver-accent text-sm font-bold text-ink-900"
          aria-label="User avatar"
        >
          {initial}
        </div>
        <button
          type="button"
          onClick={() => (isDemo ? exitDemo() : signOut())}
          className="btn-ghost flex-none px-3 py-2 text-sm"
        >
          {isDemo ? "Exit demo" : "Sign out"}
        </button>
      </div>
    </header>
  );
}
