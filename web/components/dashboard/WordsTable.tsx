import type { SavedWordRow } from "@/lib/types";

export function WordsTable({ words }: { words: SavedWordRow[] }) {
  return (
    <div className="overflow-hidden rounded-[var(--play-radius)] border border-[var(--play-border)] bg-white shadow-[var(--play-shadow-card)]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <th className="px-4 py-3">Word</th>
              <th className="px-4 py-3">Translation</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Saved</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {words.map((w, i) => (
              <tr
                key={w.id}
                className={i % 2 === 0 ? "bg-white" : "bg-zinc-50/50"}
              >
                <td className="px-4 py-3 font-semibold text-zinc-900">
                  {w.word}
                </td>
                <td className="max-w-xs px-4 py-3 text-zinc-600">
                  {w.translation ?? "—"}
                </td>
                <td className="px-4 py-3 text-zinc-500">
                  {w.language ?? "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-400">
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
