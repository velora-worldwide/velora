"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavItem {
  href: string;
  label: string;
  icon: string; // simple geometric glyphs — no emoji, per design system
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: "▦" },
  { href: "/tasks", label: "Tasks", icon: "✓" },
  { href: "/projects", label: "Projects", icon: "▤" },
  { href: "/calendar", label: "Calendar", icon: "▩" },
  { href: "/goals", label: "Goals", icon: "◎" },
  { href: "/habits", label: "Habits", icon: "↻" },
  { href: "/focus", label: "Focus Mode", icon: "◉" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="glass-panel sticky top-4 flex h-[calc(100vh-2rem)] w-60 flex-none flex-col p-5">
      <div className="mb-8 flex items-center gap-3 px-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-mark.svg" alt="VELORA logo" width={42} height={42} className="flex-none" />
        <div>
          <p className="bg-silver-accent bg-clip-text text-2xl font-bold tracking-[0.22em] text-transparent">
            VELORA
          </p>
          <p className="mt-0.5 text-xs tracking-wide text-mist-secondary">
            All-in-One Super Platform
          </p>
        </div>
      </div>

      <nav className="flex flex-col gap-1" aria-label="Productivity Hub">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-control px-3 py-2.5 text-sm transition-colors ${
                active
                  ? "border border-white/15 bg-white/10 font-semibold text-mist-primary"
                  : "border border-transparent text-mist-secondary hover:bg-white/5 hover:text-mist-primary"
              }`}
            >
              <span className="w-5 text-center text-base leading-none" aria-hidden>
                {item.icon}
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto px-1 pt-6">
        <p className="text-[11px] uppercase tracking-[0.18em] text-mist-faint">
          Phase 1 · Productivity Hub
        </p>
      </div>
    </aside>
  );
}
