import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in · Lexi",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const nextPath = next?.startsWith("/") ? next : "/dashboard";

  return (
    <div className="lb-page-gradient flex min-h-full flex-1 flex-col px-4 py-12 sm:px-6 sm:py-16">
      <div className="mx-auto mb-8 w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--lb-muted)] transition hover:text-[var(--foreground)]"
        >
          <span aria-hidden>←</span> Back to home
        </Link>
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center pb-12">
        <div className="lb-glass rounded-[28px] p-8 sm:p-10">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--lb-indigo-soft)] text-xl text-[var(--lb-indigo)]">
              ◆
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
              Welcome back
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--lb-muted)]">
              We&apos;ll email you a magic link—same account as the LexiBites browser extension.
            </p>
          </div>
          <LoginForm nextPath={nextPath} />
        </div>

        <p className="mt-8 text-center text-xs leading-relaxed text-[var(--lb-muted2)]">
          Don&apos;t forget to add your site URL +{" "}
          <code className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[0.7rem] text-slate-700">
            /auth/callback
          </code>{" "}
          in Supabase → Authentication → Redirect URLs (production + localhost for dev).
        </p>
      </main>
    </div>
  );
}
