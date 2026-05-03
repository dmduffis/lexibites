import type { ReactNode } from "react";

/**
 * Neo-brutalist deck card: white face, thin black stroke, solid indigo offset
 * shadow (no blur). Parent link should use `className="group"` for hover lift.
 */
export function DeckTile({ children }: { children: ReactNode }) {
  return (
    <div className="pb-2 pr-2">
      <div
        className={
          "flex h-full min-h-34 w-full flex-col rounded-3xl border border-pitch-black " +
          "bg-light-linen p-5 " +
          "shadow-[6px_6px_0_0_var(--color-deck-brutal-shadow)] " +
          "transition-[transform,box-shadow,background-color] duration-150 ease-out " +
          "motion-reduce:transition-none " +
          "group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 " +
          "group-hover:bg-marketplace-gray " +
          "group-hover:shadow-[4px_4px_0_0_var(--color-deck-brutal-shadow)]"
        }
      >
        {children}
      </div>
    </div>
  );
}
