import type { SavedWordRow } from "@/lib/types";

export function WordsTable({ words }: { words: SavedWordRow[] }) {
  return (
    <div className="gm-card overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[14px]">
          <thead>
            <tr className="border-b border-graphite-border bg-marketplace-gray text-[11px] font-semibold uppercase tracking-[0.06em] text-graphite-border">
              <th className="px-4 py-3">Word</th>
              <th className="px-4 py-3">Translation</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Saved</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-graphite-border">
            {words.map((w, i) => (
              <tr
                key={w.id}
                className={i % 2 === 0 ? "bg-light-linen" : "bg-marketplace-gray/60"}
              >
                <td className="px-4 py-3 font-semibold text-pitch-black">
                  {w.word}
                </td>
                <td className="max-w-xs px-4 py-3 text-graphite-border">
                  {w.translation ?? "—"}
                </td>
                <td className="px-4 py-3 text-graphite-border">
                  {w.language ?? "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-[12px] text-graphite-border">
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
