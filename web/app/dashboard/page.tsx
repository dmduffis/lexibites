import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Dashboard · Lexi",
};

export default async function DashboardHomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ count: wordCount }, { count: deckCount }] = await Promise.all([
    supabase
      .from("saved_words")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("study_decks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
  ]);

  const { data: recent } = await supabase
    .from("saved_words")
    .select("id, word, translation, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(5);

  const words = wordCount ?? 0;
  const decks = deckCount ?? 0;

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Dashboard</h1>
      <p className="mt-1 text-sm text-[var(--lb-muted)]">
        Your vocabulary hub — like flashcards, built from what you save while watching.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="lb-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lb-muted2)]">Words saved</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[var(--lb-indigo-text)]">{words}</p>
          <Link href="/dashboard/words" className="mt-3 inline-block text-sm font-semibold text-[var(--lb-indigo)] hover:underline">
            Browse library →
          </Link>
        </div>
        <div className="lb-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lb-muted2)]">Study sets</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[var(--lb-teal)]">{decks}</p>
          <Link href="/dashboard/decks" className="mt-3 inline-block text-sm font-semibold text-[var(--lb-indigo)] hover:underline">
            Manage decks →
          </Link>
        </div>
        <div className="lb-card flex flex-col justify-center p-5">
          <p className="text-sm font-medium text-[var(--foreground)]">Ready to review?</p>
          <p className="mt-1 text-sm text-[var(--lb-muted)]">Open a deck and run a flashcard session.</p>
          <Link href="/dashboard/decks" className="lb-btn-primary mt-4 w-full text-center sm:w-auto">
            Go to decks
          </Link>
        </div>
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">Recently saved</h2>
          <Link href="/dashboard/words" className="text-sm font-semibold text-[var(--lb-indigo)] hover:underline">
            View all
          </Link>
        </div>
        {!recent?.length ? (
          <div className="lb-card px-4 py-8 text-center text-sm text-[var(--lb-muted)]">
            No words yet. Save words from the LexiBites extension while you watch — they sync here when you&apos;re signed in.
          </div>
        ) : (
          <ul className="lb-card divide-y divide-[var(--lb-border)] overflow-hidden p-0">
            {recent.map((w) => (
              <li key={w.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
                <div>
                  <span className="font-semibold text-[var(--foreground)]">{w.word}</span>
                  {w.translation ? (
                    <span className="ml-2 text-sm text-[var(--lb-muted)]">{w.translation}</span>
                  ) : null}
                </div>
                <time className="text-xs text-[var(--lb-muted2)]" dateTime={w.created_at}>
                  {new Date(w.created_at).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
