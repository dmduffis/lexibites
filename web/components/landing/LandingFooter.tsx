import Link from "next/link";

export function LandingFooter() {
  return (
    <footer className="border-t border-[var(--lb-border)] bg-[var(--lb-surface)] px-4 py-12 sm:px-6">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 sm:flex-row">
        <div className="flex items-center gap-2 font-bold text-[var(--foreground)]">
          <span className="text-[var(--lb-indigo)]" aria-hidden>
            ◆
          </span>
          LexiBites
        </div>
        <nav className="flex flex-wrap justify-center gap-6 text-sm font-medium text-[var(--lb-muted)]">
          <Link href="/login" className="hover:text-[var(--foreground)]">
            Sign in
          </Link>
          <Link href="/dashboard" className="hover:text-[var(--foreground)]">
            Dashboard
          </Link>
        </nav>
        <p className="text-center text-xs text-[var(--lb-muted2)] sm:text-right">
          © {new Date().getFullYear()} LexiBites · Learn from context
        </p>
      </div>
    </footer>
  );
}
