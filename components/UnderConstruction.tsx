import GlassCard from "@/components/GlassCard";

interface UnderConstructionProps {
  module: string;
  description: string;
}

/** Placeholder for a Phase 1 module that hasn't been built yet. */
export default function UnderConstruction({ module, description }: UnderConstructionProps) {
  return (
    <GlassCard title={module} subtitle="Under construction — coming next in Phase 1" strong>
      <div className="flex min-h-[140px] flex-col items-start justify-center gap-2">
        <p className="max-w-md text-sm leading-relaxed text-mist-secondary">{description}</p>
        <p className="text-xs uppercase tracking-[0.16em] text-mist-faint">
          Phase 1 · Productivity Hub
        </p>
      </div>
    </GlassCard>
  );
}
