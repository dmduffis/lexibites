import Link from "next/link";

export default function Home() {
  return (
    <div className="relative flex min-h-full flex-1 flex-col items-center justify-center overflow-hidden bg-light-linen px-6 py-24">
      {/* Decorative accents only (not for interactive states) */}
      <div
        className="pointer-events-none absolute -right-8 top-24 h-40 w-40 rounded-full border-2 border-pitch-black bg-creator-pink opacity-90"
        style={{ transform: "rotate(-12deg)" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute bottom-32 left-8 h-24 w-24 rounded-full bg-sunshine-yellow"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute top-1/3 left-1/4 h-16 w-16 rounded-full border border-pitch-black bg-lime-glow"
        aria-hidden
      />

      <main className="relative z-10 w-full max-w-2xl text-center">
        <p className="gm-caption font-medium text-pitch-black">
          Lexi · LexiBites
        </p>
        <h1 className="gm-heading-lg mt-6 max-w-xl text-balance">
          Learn from the shows you love
        </h1>
        <p className="mx-auto mt-6 max-w-lg text-[20px] leading-[1.33] tracking-[-0.34px] text-pitch-black">
          Sign in to see words you&apos;ve saved from the extension, and use
          this site as your email magic-link destination.
        </p>
        <div className="mt-12 flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:justify-center">
          <Link href="/login" className="gm-btn-primary">
            Sign in
          </Link>
          <Link href="/dashboard" className="gm-btn-outline-pill py-3">
            Your words
          </Link>
        </div>

        <div className="gm-card mx-auto mt-12 max-w-xl px-6 py-5 text-left">
          <p className="text-[14px] leading-[1.43] tracking-[-0.406px] text-graphite-border">
            Add{" "}
            <code className="rounded border border-graphite-border bg-marketplace-gray px-1.5 py-0.5 font-mono text-[13px] text-pitch-black">
              /auth/callback
            </code>{" "}
            to Supabase → Authentication → URL configuration → Redirect URLs
            (e.g.{" "}
            <code className="rounded border border-graphite-border bg-marketplace-gray px-1.5 py-0.5 font-mono text-[13px] text-pitch-black">
              https://your-domain.com/auth/callback
            </code>{" "}
            and{" "}
            <code className="rounded border border-graphite-border bg-marketplace-gray px-1.5 py-0.5 font-mono text-[13px] text-pitch-black">
              http://localhost:3000/auth/callback
            </code>{" "}
            for dev).
          </p>
        </div>
      </main>
    </div>
  );
}
