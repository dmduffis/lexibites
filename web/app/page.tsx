import Link from "next/link";

export default function Home() {
  return (
    <div className="relative flex min-h-full flex-1 flex-col items-center justify-center overflow-hidden bg-warm-canvas px-6 py-24">
      <div
        className="pointer-events-none absolute -right-24 top-16 h-72 w-72 rounded-full bg-stone-surface opacity-80 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -left-16 bottom-8 h-56 w-56 rounded-full bg-parchment-card opacity-90 blur-3xl"
        aria-hidden
      />
      <main className="relative w-full max-w-[1200px] px-4 text-center">
        <p className="text-sm font-medium tracking-tight text-ash">
          Lexi · LexiBites
        </p>
        <h1 className="lexi-display mt-4 text-balance text-[clamp(2rem,5vw,2.75rem)] text-charcoal-primary">
          Learn from the shows you love
        </h1>
        <p className="mx-auto mt-5 max-w-lg text-lg leading-relaxed text-graphite">
          Sign in to see words you&apos;ve saved from the extension, and use
          this site as your email magic-link destination.
        </p>
        <div className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:justify-center">
          <Link href="/login" className="lexi-btn-primary inline-flex justify-center">
            Sign in
          </Link>
          <Link
            href="/dashboard"
            className="lexi-btn-secondary inline-flex justify-center"
          >
            Your words
          </Link>
        </div>
        <div className="lexi-card mx-auto mt-14 max-w-xl px-5 py-4 text-left text-xs text-ash">
          <p>
            Add{" "}
            <code className="rounded-md bg-stone-surface px-1.5 py-0.5 font-mono text-[11px] text-charcoal-primary">
              /auth/callback
            </code>{" "}
            to Supabase → Authentication → URL configuration → Redirect URLs
            (e.g.{" "}
            <code className="rounded-md bg-stone-surface px-1.5 py-0.5 font-mono text-[11px] text-charcoal-primary">
              https://your-domain.com/auth/callback
            </code>{" "}
            and{" "}
            <code className="rounded-md bg-stone-surface px-1.5 py-0.5 font-mono text-[11px] text-charcoal-primary">
              http://localhost:3000/auth/callback
            </code>{" "}
            for dev).
          </p>
        </div>
      </main>
    </div>
  );
}
