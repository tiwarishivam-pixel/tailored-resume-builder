import type { ReactNode } from "react";

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <section className="os-card p-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{body}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </section>
  );
}

export function FirstRunHint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

export function PageSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }, (_, index) => (
        <section key={index} className="os-card space-y-2 p-4">
          <div className="skeleton h-4 w-40" />
          <div className="skeleton h-16 w-full" />
        </section>
      ))}
    </div>
  );
}
