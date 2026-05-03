import Link from "next/link";

const links = [
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#extension", label: "Extension" },
] as const;

export function LandingNav() {
  return (
    <header className="sticky top-0 z-50 px-4 pt-4 sm:px-6">
      <div className="lb-nav-pill mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold tracking-tight text-[var(--foreground)]"
        >
          <span className="text-[var(--lb-indigo)]" aria-hidden>
            ◆
          </span>
          LexiBites
        </Link>
        <nav className="hidden items-center gap-1 sm:flex">
          {links.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-[var(--lb-muted)] transition hover:bg-white/80 hover:text-[var(--foreground)]"
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="rounded-full px-4 py-2 text-sm font-semibold text-[var(--lb-indigo)] transition hover:bg-[var(--lb-indigo-soft)]"
          >
            Sign in
          </Link>
          <Link href="/login" className="lb-btn-primary hidden py-2.5 text-sm sm:inline-flex">
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
