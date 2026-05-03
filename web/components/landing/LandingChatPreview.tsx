/** Decorative chat mock — visual only */

export function LandingChatPreview() {
  return (
    <section id="features" className="relative mx-auto max-w-5xl px-4 pb-20 sm:px-6">
      <div className="relative">
        <div className="pointer-events-none absolute -left-8 top-1/4 hidden text-xs font-semibold text-[var(--lb-teal)] opacity-90 xl:block">
          ↗ Daily vocabulary
        </div>
        <div className="pointer-events-none absolute -right-6 top-1/3 hidden text-xs font-semibold text-[var(--lb-indigo)] opacity-90 xl:block">
          AI explanations ↖
        </div>

        <div className="lb-glass relative overflow-hidden rounded-[28px] p-6 sm:p-10">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--lb-border)] pb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lb-muted2)]">
                Lexi chat
              </p>
              <p className="mt-1 font-semibold text-[var(--foreground)]">Ask about this moment</p>
            </div>
            <div className="flex gap-2">
              <span className="rounded-full bg-[var(--lb-indigo-soft)] px-3 py-1 text-xs font-medium text-[var(--lb-indigo-text)]">
                🇩🇪 German
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                🇺🇸 English gloss
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-start">
              <div className="lb-glass-subtle max-w-[85%] rounded-2xl rounded-tl-md px-4 py-3 text-left text-sm leading-relaxed text-[var(--foreground)]">
                Your daily line is ready — tap any word in subtitles on Netflix or YouTube.
              </div>
            </div>
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-gradient-to-br from-[var(--lb-indigo)] to-[#6366f1] px-4 py-3 text-left text-sm leading-relaxed text-white shadow-md">
                What does <em className="font-semibold not-italic">die Geduld</em> mean in this scene?
              </div>
            </div>
            <div className="flex justify-start">
              <div className="lb-glass-subtle max-w-[85%] rounded-2xl rounded-tl-md px-4 py-3 text-left text-sm leading-relaxed text-[var(--foreground)]">
                Here it means <strong>patience</strong>—they&apos;re not asking for the dictionary sense of
                “endurance,” but staying calm in the conversation.
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-2">
            {["Flashcards", "Saved words", "Same-line gloss"].map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[var(--lb-border)] bg-white/60 px-3 py-1 text-xs font-medium text-[var(--lb-muted)]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
