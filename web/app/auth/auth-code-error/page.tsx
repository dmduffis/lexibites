import Link from "next/link";

export default function AuthCodeErrorPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-4 bg-warm-canvas px-6">
      <h1 className="font-display text-xl font-semibold text-charcoal-primary">
        Sign-in link issue
      </h1>
      <p className="text-graphite">
        That confirmation link is invalid or expired. Request a new link from
        the login page.
      </p>
      <Link href="/login" className="lexi-btn-primary inline-flex w-fit">
        Back to login
      </Link>
    </div>
  );
}
