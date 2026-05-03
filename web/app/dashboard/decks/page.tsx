import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CreateDeckForm } from "@/components/dashboard/CreateDeckForm";

export const metadata = {
  title: "Decks · Lexi",
};

export default async function DecksPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: decks, error } = await supabase
    .from("study_decks")
    .select(
      `
      id,
      name,
      created_at,
      deck_words ( id )
    `,
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Study decks</h1>
      <p className="mt-1 text-sm text-[var(--lb-muted)]">
        Quizlet-style sets built from your saved words. Create a deck, add terms, then study with flashcards.
      </p>

      <div className="lb-card mt-8 p-5">
        <CreateDeckForm />
      </div>

      {error ? (
        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Could not load decks: {error.message}
          {error.message.includes("relation") || error.message.includes("does not exist") ? (
            <span className="mt-2 block">
              Run the latest Supabase migration (<code className="rounded bg-amber-100 px-1">study_decks</code>) so
              decks are available.
            </span>
          ) : null}
        </p>
      ) : !decks?.length ? (
        <p className="mt-8 text-center text-sm text-[var(--lb-muted)]">
          No decks yet — name your first set above.
        </p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {decks.map((d) => {
            const n = Array.isArray(d.deck_words) ? d.deck_words.length : 0;
            return (
              <li key={d.id}>
                <Link
                  href={`/dashboard/decks/${d.id}`}
                  className="lb-card block p-5 transition hover:border-[var(--lb-indigo-ring)] hover:shadow-md"
                >
                  <h2 className="font-semibold text-[var(--foreground)]">{d.name}</h2>
                  <p className="mt-2 text-sm text-[var(--lb-muted)]">
                    {n} {n === 1 ? "term" : "terms"}
                  </p>
                  <span className="mt-3 inline-block text-sm font-semibold text-[var(--lb-indigo)]">Open →</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
