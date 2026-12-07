"use client";

import { exitDemo, useSession } from "@/lib/auth";

/** Slim banner shown on every page while browsing the demo workspace. */
export default function DemoBanner() {
  const session = useSession();
  if (!session || session.kind !== "demo") return null;

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-glass border border-[#c9a86a]/35 bg-[#c9a86a]/10 px-4 py-3">
      <p className="min-w-0 flex-1 text-sm leading-relaxed text-mist-primary">
        <span className="font-semibold">Demo mode</span> — this tutorial
        workspace has sample data so you can see how VELORA works. Your real
        account starts empty.
      </p>
      <button
        type="button"
        onClick={() => exitDemo()}
        className="btn-ghost flex-none px-3 py-1.5 text-sm"
      >
        Exit demo
      </button>
    </div>
  );
}
