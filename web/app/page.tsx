import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center bg-zinc-50 px-6 py-24">
      <main className="w-full max-w-lg text-center">
        <p className="text-sm font-medium text-indigo-600">Lexi · LexiBites</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900">
          Learn from the shows you love
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-zinc-600">
          Sign in to see words you&apos;ve saved from the extension, and use
          this site as your email magic-link destination.
        </p>
        <div className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-full bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            Sign in
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-full border border-zinc-300 bg-white px-6 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            Your words
          </Link>
        </div>
        <p className="mt-10 text-xs text-zinc-500">
          Add <code className="rounded bg-zinc-200/80 px-1.5 py-0.5">/auth/callback</code>{" "}
          to Supabase → Authentication → URL configuration → Redirect URLs
          (e.g. <code className="rounded bg-zinc-200/80 px-1.5 py-0.5">https://your-domain.com/auth/callback</code>{" "}
          and <code className="rounded bg-zinc-200/80 px-1.5 py-0.5">http://localhost:3000/auth/callback</code>
          for dev).
        </p>
      </main>
    </div>
  );
}
