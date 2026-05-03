import Link from "next/link";

export function LandingHero() {
  return (
    <section className="mx-auto max-w-4xl px-4 pb-16 pt-10 text-center sm:px-6 sm:pt-16">
      <p className="text-sm font-semibold uppercase tracking-widest text-[var(--lb-indigo)]">
        Subtitle learning, reimagined
      </p>
      <h1 className="mt-4 text-4xl font-bold leading-[1.1] tracking-tight text-[var(--foreground)] sm:text-5xl md:text-[3.25rem]">
        The future of language learning with{" "}
        <span className="bg-gradient-to-r from-[var(--lb-indigo)] to-[var(--lb-teal)] bg-clip-text text-transparent">
          real context
        </span>
      </h1>
      <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-[var(--lb-muted)] sm:text-xl">
        Tap words in the shows you watch, save them in one click, and turn your queue into
        flashcard decks—grounded in the actual lines you heard.
      </p>
      <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link href="/login" className="lb-btn-dark px-8 py-3.5 text-base">
          <span aria-hidden>✦</span>
          Start free
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-full border border-[var(--lb-border)] bg-white/90 px-8 py-3.5 text-base font-semibold text-[var(--foreground)] shadow-sm backdrop-blur hover:bg-white"
        >
          Open dashboard
        </Link>
      </div>
    </section>
  );
}
