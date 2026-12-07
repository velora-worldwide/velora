"use client";

import { usePathname } from "next/navigation";
import { exitDemo, signOut, useCurrentAccount, useSession } from "@/lib/auth";

const TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/tasks": "Tasks",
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

export default function Topbar() {
  const pathname = usePathname();
  const session = useSession();
  const account = useCurrentAccount();
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const isDemo = session?.kind === "demo";
  const displayName = isDemo ? "Demo workspace" : (account?.name ?? "");
  const initial = isDemo ? "D" : (account?.name?.trim().charAt(0).toUpperCase() ?? "V");

  return (
    <header className="glass-panel mb-6 flex items-center justify-between gap-4 px-5 py-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-mist-primary">
          {titleForPath(pathname)}
        </h1>
        <p className="text-sm text-mist-secondary">{today}</p>
      </div>

      <div className="flex items-center gap-4">
        {/* TODO: wire up global search once modules share an index. */}
        <input
          type="search"
          placeholder="Search…"
          aria-label="Search"
          className="glass-input hidden w-52 px-3 py-2 text-sm md:block"
        />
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
