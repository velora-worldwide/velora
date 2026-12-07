import type { Metadata } from "next";
import type { ReactNode } from "react";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "VELORA — All-in-One Super Platform",
  description:
    "VELORA brings your digital tools together in one place. Phase 1: Productivity Hub — Dashboard, Tasks, Projects, Calendar, Goals, Habits, Focus Mode.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-app-bg text-mist-primary">
        <div className="mx-auto flex min-h-screen w-full max-w-[1440px] gap-6 p-4">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <Topbar />
            <main className="flex-1">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
