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
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center gap-8 bg-warm-canvas px-6 py-16">
      <div>
        <Link href="/" className="lexi-link text-sm">
          ← Lexi home
        </Link>
        <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight text-charcoal-primary">
          Sign in
        </h1>
        <p className="mt-2 text-graphite">
          We&apos;ll email you a magic link — same account as the LexiBites
          extension when you use this URL in Supabase redirect settings.
        </p>
      </div>
      <LoginForm nextPath={nextPath} />
    </div>
  );
}
