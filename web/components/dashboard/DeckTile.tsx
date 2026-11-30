import type { ReactNode } from "react";

/** Deck card: white surface, hairline, cobalt tint on hover. */
export function DeckTile({ children }: { children: ReactNode }) {
  return (
    <div
      className={
        "flex h-full min-h-34 w-full flex-col rounded-[18px] border border-line " +
        "bg-surface p-5 " +
        "transition-[transform,border-color,background-color] duration-150 ease-out " +
        "motion-reduce:transition-none " +
        "group-hover:-translate-y-0.5 group-hover:border-cobalt group-hover:bg-cobalt-tint/50"
      }
    >
      {children}
    </div>
  );
}
