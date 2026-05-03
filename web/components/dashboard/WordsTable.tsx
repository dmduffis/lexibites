import type { SavedWordRow } from "@/lib/types";

export function WordsTable({ words }: { words: SavedWordRow[] }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-stone-surface bg-card shadow-[var(--shadow-inset-stone)]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-stone-surface bg-parchment-card text-[11px] font-semibold uppercase tracking-wider text-ash">
              <th className="px-4 py-3">Word</th>
              <th className="px-4 py-3">Translation</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Saved</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-surface">
            {words.map((w, i) => (
              <tr
                key={w.id}
                className={i % 2 === 0 ? "bg-card" : "bg-secondary-pill/40"}
              >
                <td className="px-4 py-3 font-semibold text-charcoal-primary">
                  {w.word}
                </td>
                <td className="max-w-xs px-4 py-3 text-graphite">
                  {w.translation ?? "—"}
                </td>
                <td className="px-4 py-3 text-ash">{w.language ?? "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-smoke">
                  {new Date(w.created_at).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
