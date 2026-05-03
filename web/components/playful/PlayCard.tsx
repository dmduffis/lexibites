import type { ReactNode } from "react";

/** Subtle surface variants — white card + inset stone border per DESIGN.md */
const tints = {
  white: "bg-card",
  lavender: "bg-parchment-card",
  peach: "bg-secondary-pill",
  mint: "bg-stone-surface",
} as const;

export type PlayTint = keyof typeof tints;

/**
 * Raised content card: inset warm-stone border (no drop shadow on normal cards).
 */
export function PlayCard({
  children,
  className = "",
  tint = "white",
}: {
  children: ReactNode;
  className?: string;
  tint?: PlayTint;
}) {
  return (
    <div
      className={`rounded-[10px] shadow-[var(--shadow-inset-stone)] ${tints[tint]} ${className}`}
    >
      {children}
    </div>
  );
}

/** Soft stacked panels behind a card (family-style depth without heavy shadow). */
export function PlayCardStack({
  children,
  tint = "lavender",
}: {
  children: ReactNode;
  tint?: PlayTint;
}) {
  return (
    <div className="relative">
      <div
        className={`absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-[10px] ${tints[tint]} opacity-60 shadow-[var(--shadow-inset-stone)]`}
        aria-hidden
      />
      <div className="relative">{children}</div>
    </div>
  );
}
