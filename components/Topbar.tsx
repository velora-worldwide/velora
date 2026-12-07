"use client";

import { usePathname } from "next/navigation";

const TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/tasks": "Tasks",
  "/projects": "Projects",
  "/calendar": "Calendar",
  "/goals": "Goals",
  "/habits": "Habits",
  "/focus": "Focus Mode",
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
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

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
        <span className="hidden text-sm font-semibold tracking-[0.22em] text-mist-secondary sm:block">
          VELORA
        </span>
        <div
          className="flex h-10 w-10 items-center justify-center rounded-full bg-silver-accent text-sm font-bold text-ink-900"
          aria-label="User avatar"
        >
          V
        </div>
      </div>
    </header>
  );
}
