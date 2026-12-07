import type { ReactNode } from "react";

interface GlassCardProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  strong?: boolean;
}

/** Frosted-glass panel used for every card in VELORA (see DESIGN.md). */
export default function GlassCard({
  title,
  subtitle,
  action,
  children,
  className = "",
  strong = false,
}: GlassCardProps) {
  return (
    <section className={`${strong ? "glass-panel-strong" : "glass-panel"} p-5 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && (
              <h2 className="text-base font-semibold tracking-tight text-mist-primary">
                {title}
              </h2>
            )}
            {subtitle && <p className="mt-0.5 text-sm text-mist-secondary">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
