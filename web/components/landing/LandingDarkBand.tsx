import Link from "next/link";

const bullets = [
  {
    title: "Context-first vocabulary",
    body: "Every card can carry the subtitle line you saved—not a random example sentence.",
  },
  {
    title: "Extension + web",
    body: "Save on the video; organize and study decks on any browser—same Supabase account.",
  },
  {
    title: "Made for binge-worthy study",
    body: "Quick lookups, optional Lexi chat for nuance, then back to the episode.",
  },
  {
    title: "Your decks, your pace",
    body: "Group words however you like—by show, topic, or difficulty—and flip cards when you’re ready.",
  },
] as const;

export function LandingDarkBand() {
  return (
    <section id="extension" className="lb-dark-band py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-indigo-300/90">
            LexiBites
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Smart, simple, subtitle-native
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-400">
            Built for learners who pick up language from stories—not only drills.
          </p>
        </div>

        <ul className="mt-14 grid gap-10 sm:grid-cols-2">
          {bullets.map((b, i) => (
            <li key={b.title} className="flex gap-4">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sm font-bold text-indigo-300"
                aria-hidden
              >
                {i + 1}
              </span>
              <div>
                <h3 className="font-semibold text-white">{b.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{b.body}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-16 flex flex-wrap items-center gap-4">
          <Link href="/login" className="lb-btn-primary py-3">
            Create free account
          </Link>
          <span className="text-sm text-slate-500">Magic-link email · no password to remember</span>
        </div>
      </div>
    </section>
  );
}
