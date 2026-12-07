"use client";

import type { ReactNode } from "react";
import DemoBanner from "@/components/DemoBanner";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import Welcome from "@/components/Welcome";
import { useSession } from "@/lib/auth";

/**
 * AppShell — the client gate around the whole app.
 * No session → the Welcome front door (Demo / Regular / Organization).
 * A session → the normal shell (sidebar + topbar + pages), unchanged.
 * In demo mode a slim banner sits under the topbar on every page.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const session = useSession();

  if (!session) {
    return <Welcome />;
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1440px] gap-6 p-4">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <DemoBanner />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
