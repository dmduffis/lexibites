import Link from "next/link";

export default function AuthCodeErrorPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="text-xl font-semibold text-zinc-900">Sign-in link issue</h1>
      <p className="text-zinc-600">
        That confirmation link is invalid or expired. Request a new link from
        the login page.
      </p>
      <Link
        href="/login"
        className="inline-flex w-fit rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        Back to login
      </Link>
    </div>
  );
}
