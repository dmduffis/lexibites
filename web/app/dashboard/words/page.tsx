import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { WordBankClient } from "./word-bank-client";

export const metadata = {
  title: "Word Bank · LexiBites",
};

export default async function WordsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard/words");
  }

  const { data: words, error } = await supabase
    .from("saved_words")
    .select("id, word, translation, context_sentence, language, created_at, video_title")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6">
        <p className="text-destructive">Could not load words: {error.message}</p>
      </div>
    );
  }

  return <WordBankClient initialWords={words || []} />;
}
