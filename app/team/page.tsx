"use client";

import GlassCard from "@/components/GlassCard";
import { useCurrentAccount, useSession } from "@/lib/auth";

/**
 * Team — an Organization feature.
 * Organization accounts see their org with the owner as the only member
 * for now (invites are coming). Demo visitors see the same page as a
 * feature preview. Regular accounts never get this nav item.
 */
export default function TeamPage() {
  const session = useSession();
  const account = useCurrentAccount();

  if (session?.kind === "account" && account?.type === "regular") {
    return (
      <GlassCard title="Team" subtitle="An Organization feature">
        <p className="py-2 text-sm leading-relaxed text-mist-secondary">
          Team workspaces are part of VELORA Organization accounts. Your
          Regular account is a personal workspace — everything you create
          here is yours alone.
        </p>
      </GlassCard>
    );
  }

  const isDemo = session?.kind === "demo";
  const orgName = isDemo ? "Your Organization" : (account?.orgName ?? "Organization");
  const ownerName = isDemo ? "You (the owner)" : (account?.name ?? "Owner");

  return (
    <div className="flex flex-col gap-6">
      <div className="px-1">
        <h2 className="text-3xl font-semibold tracking-tight text-mist-primary">
          {orgName}
        </h2>
        <p className="mt-1 text-mist-secondary">
          {isDemo
            ? "Organization feature preview — this is what business accounts see."
            : "Your organization workspace — team features grow from here."}
        </p>
        {isDemo && (
          <span className="mt-3 inline-block rounded-full border border-[#c9a86a]/40 bg-[#c9a86a]/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-[#e3cd93]">
            Organization feature preview
          </span>
        )}
      </div>

      <GlassCard title="Members" subtitle="People with access to this organization">
        <ul className="flex flex-col gap-2">
          <li className="flex items-center gap-3 rounded-control border border-white/5 bg-white/[0.03] px-3 py-2.5">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-silver-accent text-sm font-bold text-ink-900" aria-hidden>
              {ownerName.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-mist-primary">
                {ownerName}
              </span>
              <span className="block text-xs text-mist-secondary">
                {isDemo ? "Demo preview" : account?.email}
              </span>
            </span>
            <span className="flex-none rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-mist-secondary">
              Owner — you
            </span>
          </li>
        </ul>
        <p className="mt-4 text-sm text-mist-secondary">
          Invite members — coming soon. Organization accounts will be able to
          invite teammates by email and work in shared projects.
        </p>
      </GlassCard>
    </div>
  );
}
