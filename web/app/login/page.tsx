import Link from "next/link";
import { OAUTH_CANCELLED_VALUE } from "@/lib/oauthCancelled";
import { sanitizePostLoginNextParam } from "@/lib/postLoginRedirect";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in to Lexicat",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; oauth?: string }>;
}) {
  const params = await searchParams;
  const { next } = params;
  const oauthCancelled =
    params.oauth === OAUTH_CANCELLED_VALUE;
  const nextPath = sanitizePostLoginNextParam(next);
  const primeReturnStorage =
    typeof next === "string" && next.trim().length > 0;
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center gap-12 bg-light-linen px-6 py-16">
      <div>
        <Link href="/" className="gm-link text-[14px] leading-[1.43]">
          ← Lexicat home
        </Link>
        <h1 className="gm-heading mt-4 text-[36px]">Sign in</h1>
        <p className="mt-3 text-[16px] leading-[1.4] tracking-[-0.32px] text-pitch-black">
          Sign in with Google, or we&apos;ll email you a magic link. Use the same
          account as the Lexicat extension once redirects match your app URL in Supabase.
        </p>
        {oauthCancelled ? (
          <p
            className="mt-4 rounded-lg border border-graphite-border bg-white px-4 py-3 text-[14px] leading-[1.43] text-pitch-black"
            role="alert"
          >
            Google sign-in didn&apos;t finish (access wasn&apos;t approved or the
            window was closed). Try again, or use an email magic link below.
          </p>
        ) : null}
      </div>
      <LoginForm nextPath={nextPath} primeReturnStorage={primeReturnStorage} />
    </div>
  );
}
