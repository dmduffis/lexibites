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
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center gap-12 bg-light-linen px-6 py-16">
      <div>
        <Link href="/" className="gm-link text-[14px] leading-[1.43]">
          ← Lexi home
        </Link>
        <h1 className="gm-heading mt-4 text-[36px]">Sign in</h1>
        <p className="mt-3 text-[16px] leading-[1.4] tracking-[-0.32px] text-pitch-black">
          We&apos;ll email you a magic link — same account as the LexiBites
          extension when you use this URL in Supabase redirect settings.
        </p>
      </div>
      <LoginForm nextPath={nextPath} />
    </div>
  );
}
