import type { SavedWordRow } from "@/lib/types";

export function WordsTable({ words }: { words: SavedWordRow[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#1a1a1d]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-white/[0.06] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <th className="px-4 py-3">Word</th>
              <th className="px-4 py-3">Translation</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Saved</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.04]">
            {words.map((w, i) => (
              <tr
                key={w.id}
                className={
                  i % 2 === 0 ? "bg-white/[0.02]" : "bg-transparent"
                }
              >
                <td className="px-4 py-3 font-medium text-zinc-100">
                  {w.word}
                </td>
                <td className="max-w-xs px-4 py-3 text-zinc-400">
                  {w.translation ?? "—"}
                </td>
                <td className="px-4 py-3 text-zinc-500">
                  {w.language ?? "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-500">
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
