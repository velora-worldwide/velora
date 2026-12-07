"use client";

import type { ReactNode } from "react";
import DemoBanner from "@/components/DemoBanner";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import Welcome from "@/components/Welcome";
import { useAuthReady, useSession } from "@/lib/auth";
import { useDataReady } from "@/lib/store";

/**
 * AppShell — the client gate around the whole app.
 * Restoring the Supabase session → a brief, subtle loading screen.
 * No session → the Welcome front door (Demo / Regular / Organization).
 * A session → the normal shell (sidebar + topbar + pages); for account
 * sessions the pages wait until the account's data has loaded from
 * Supabase. In demo mode a slim banner sits under the topbar.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const session = useSession();
  const authReady = useAuthReady();
  const dataReady = useDataReady();

  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-mark.svg" alt="VELORA logo" width={56} height={56} className="opacity-80" />
        <p className="animate-pulse text-sm tracking-wide text-mist-secondary">
          Loading…
        </p>
      </div>
    );
  }

  if (!session) {
    return <Welcome />;
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1440px] gap-6 p-4">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <DemoBanner />
        <main className="flex-1">
          {dataReady ? (
            children
          ) : (
            <div className="flex h-full min-h-[40vh] items-center justify-center">
              <p className="animate-pulse text-sm tracking-wide text-mist-secondary">
                Loading your workspace…
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
