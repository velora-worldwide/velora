"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCurrentAccount, useSession } from "@/lib/auth";

interface NavItem {
  href: string;
  label: string;
  icon: string; // simple geometric glyphs — no emoji, per design system
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: "▦" },
  { href: "/tasks", label: "Tasks", icon: "✓" },
  { href: "/notes", label: "Notes", icon: "✎" },
  { href: "/projects", label: "Projects", icon: "▤" },
  { href: "/calendar", label: "Calendar", icon: "▩" },
  { href: "/goals", label: "Goals", icon: "◎" },
  { href: "/habits", label: "Habits", icon: "↻" },
  { href: "/focus", label: "Focus Mode", icon: "◉" },
];

/** Team is an Organization feature — regular accounts never see it. */
const TEAM_ITEM: NavItem = { href: "/team", label: "Team", icon: "◫" };
const SETTINGS_ITEM: NavItem = { href: "/settings", label: "Settings", icon: "⚙" };

export default function Sidebar() {
  const pathname = usePathname();
  const session = useSession();
  const account = useCurrentAccount();

  const showTeam =
    session?.kind === "demo" ||
    (session?.kind === "account" && account?.type === "organization");
  const navItems = showTeam
    ? [...NAV_ITEMS, TEAM_ITEM, SETTINGS_ITEM]
    : [...NAV_ITEMS, SETTINGS_ITEM];

  /* Who am I? — shown under the logo. */
  let identityTitle = "";
  let identitySub = "";
  if (session?.kind === "demo") {
    identityTitle = "Demo workspace";
    identitySub = "Tutorial · sample data";
  } else if (account?.type === "organization") {
    identityTitle = account.orgName ?? "Organization";
    identitySub = `Organization · ${account.name}`;
  } else if (account) {
    identityTitle = account.name;
    identitySub = "Regular account";
  }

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

      {identityTitle && (
        <div className="mb-6 rounded-control border border-white/10 bg-white/[0.04] px-3 py-2.5">
          <p className="truncate text-sm font-medium text-mist-primary">{identityTitle}</p>
          <p className="truncate text-xs text-mist-secondary">{identitySub}</p>
        </div>
      )}

      <nav className="flex flex-col gap-1" aria-label="Productivity Hub">
        {navItems.map((item) => {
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
