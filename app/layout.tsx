import type { Metadata } from "next";
import type { ReactNode } from "react";
import AppShell from "@/components/AppShell";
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
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
