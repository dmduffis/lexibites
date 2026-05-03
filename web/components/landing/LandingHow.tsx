const steps = [
  {
    title: "Watch with captions",
    body: "Turn on subtitles on YouTube or Netflix. Lexi highlights words without breaking your flow.",
  },
  {
    title: "Tap & save",
    body: "See a translation inline and save a bite with timestamp—no copy-paste.",
  },
  {
    title: "Review like Quizlet",
    body: "Build decks from your library on the web and run flashcards whenever you want.",
  },
] as const;

export function LandingHow() {
  return (
    <section id="how" className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold tracking-tight text-[var(--foreground)]">
          Learning shouldn&apos;t feel like homework
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-[var(--lb-muted)]">
          Three steps—minimal friction from scene to spaced repetition.
        </p>
      </div>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {steps.map((s, i) => (
          <div key={s.title} className="lb-glass-subtle rounded-2xl p-6 text-left">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--lb-indigo-soft)] text-sm font-bold text-[var(--lb-indigo-text)]">
              {i + 1}
            </span>
            <h3 className="mt-4 font-semibold text-[var(--foreground)]">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--lb-muted)]">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
