import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Progress · LexiBites",
};

export default async function ProgressPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard/progress");
  }

  const { data: words } = await supabase
    .from("saved_words")
    .select("id, word, language, created_at")
    .order("created_at", { ascending: false });

  const totalWords = words?.length || 0;

  // Words per day for the last 7 days
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    date.setHours(0, 0, 0, 0);
    return date;
  });

  const wordsPerDay = last7Days.map((date) => {
    const nextDay = new Date(date);
    nextDay.setDate(nextDay.getDate() + 1);
    const count =
      words?.filter((w) => {
        const created = new Date(w.created_at);
        return created >= date && created < nextDay;
      }).length || 0;
    return {
      date: date.toLocaleDateString("en-US", { weekday: "short" }),
      count,
    };
  });

  const maxCount = Math.max(...wordsPerDay.map((d) => d.count), 1);

  // Words by language
  const languageCounts: Record<string, number> = {};
  words?.forEach((w) => {
    const lang = w.language || "Unknown";
    languageCounts[lang] = (languageCounts[lang] || 0) + 1;
  });

  const languageData = Object.entries(languageCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Progress</h1>
        <p className="mt-1 text-muted-foreground">
          Track your vocabulary learning journey.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Activity Chart */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold text-foreground">
            Weekly Activity
          </h2>
          <p className="text-sm text-muted-foreground">Words saved per day</p>

          <div className="mt-6 flex items-end justify-between gap-2 h-40">
            {wordsPerDay.map((day, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <div
                  className="w-full rounded-t-md bg-primary/80 transition-all hover:bg-primary"
                  style={{
                    height: `${(day.count / maxCount) * 100}%`,
                    minHeight: day.count > 0 ? "8px" : "2px",
                  }}
                />
                <span className="text-xs text-muted-foreground">{day.date}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Language Distribution */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold text-foreground">
            Languages
          </h2>
          <p className="text-sm text-muted-foreground">
            Words saved by language
          </p>

          <div className="mt-6 space-y-4">
            {languageData.length === 0 ? (
              <p className="text-sm text-muted-foreground">No data yet</p>
            ) : (
              languageData.map(([lang, count]) => (
                <div key={lang}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-foreground">{lang}</span>
                    <span className="text-muted-foreground">{count} words</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
                      style={{
                        width: `${(count / totalWords) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Total Words</p>
          <p className="mt-1 text-3xl font-bold text-foreground">{totalWords}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Languages</p>
          <p className="mt-1 text-3xl font-bold text-foreground">
            {Object.keys(languageCounts).length}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">This Week</p>
          <p className="mt-1 text-3xl font-bold text-foreground">
            {wordsPerDay.reduce((sum, d) => sum + d.count, 0)}
          </p>
        </div>
      </div>
    </div>
  );
}
