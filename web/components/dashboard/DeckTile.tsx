import type { ReactNode } from "react";

/**
 * Stacked “deck of cards” silhouette — two offset back plates (borders only) + front face.
 * Use with `className="group"` on the parent link for hover. Gumroad: pitch black, linework, no drop shadow on the stack itself.
 */
export function DeckTile({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate w-full">
      <div
        className="pointer-events-none absolute inset-0 z-0 translate-x-3 translate-y-3 rounded-2xl border border-subtle-ash bg-marketplace-gray"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 z-1 translate-x-1.5 translate-y-1.5 rounded-2xl border border-graphite-border bg-light-linen"
        aria-hidden
      />
      <div className="relative z-10 flex h-full min-h-34 w-full flex-col rounded-2xl border-2 border-pitch-black bg-light-linen p-5 transition-colors group-hover:bg-marketplace-gray">
        {children}
      </div>
    </div>
  );
}
