import type { ReactNode } from "react";

export function DashboardPageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header>
      {eyebrow ? (
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="mt-2 font-display text-[36px] font-extrabold leading-none tracking-[-0.04em] text-ink sm:text-[44px]">
        {title}
      </h1>
      {children ? (
        <div className="mt-3 max-w-xl text-[15px] leading-snug text-ink-soft">
          {children}
        </div>
      ) : null}
    </header>
  );
}
