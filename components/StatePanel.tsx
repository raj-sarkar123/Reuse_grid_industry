import { PackageOpen, AlertCircle } from "lucide-react";
import type { ReactNode } from "react";
export function StatePanel({
  title,
  children,
  action,
  failed = false,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  failed?: boolean;
}) {
  const Icon = failed ? AlertCircle : PackageOpen;
  return (
    <div
      role={failed ? "alert" : "status"}
      className="state-panel flex gap-3 items-start text-body-sm text-text-secondary"
    >
      <Icon aria-hidden className="shrink-0 text-primary" size={22} />
      <div className="grid gap-2 min-w-0">
        <h3 className="text-title-md text-on-surface">{title}</h3>
        <p>{children}</p>
        {action && <div className="text-primary text-label-lg">{action}</div>}
      </div>
    </div>
  );
}
export function LoadingCards({ label }: { label: string }) {
  return (
    <main className="company-shell motion-safe:animate-pulse" role="status">
      <p className="text-headline-sm">{label}</p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            className="rounded h-72 bg-surface-subtle border border-border"
            key={i}
          />
        ))}
      </div>
    </main>
  );
}
