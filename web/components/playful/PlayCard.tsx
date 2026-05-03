import type { ReactNode } from "react";

const tints = {
  white: "bg-white",
  lavender: "bg-gradient-to-b from-violet-50/90 to-white",
  peach: "bg-gradient-to-b from-orange-50/90 to-white",
  mint: "bg-gradient-to-b from-emerald-50/80 to-white",
} as const;

export type PlayTint = keyof typeof tints;

/**
 * Extension-aligned raised card: soft border, layered shadow (playful depth).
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
      className={`rounded-[22px] border border-[var(--play-border)] shadow-[var(--play-shadow-card)] ${tints[tint]} ${className}`}
    >
      {children}
    </div>
  );
}

/** Offset “sticker” stack behind a card (neo-playful). */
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
        className={`absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-[22px] ${tints[tint]} opacity-50 shadow-[var(--play-shadow-sticker)]`}
        aria-hidden
      />
      <div className="relative">{children}</div>
    </div>
  );
}
