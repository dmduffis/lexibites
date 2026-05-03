"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/watch", label: "Watch" },
  { href: "/dashboard/words", label: "Words" },
  { href: "/dashboard/decks", label: "Decks" },
];

export function DashboardShell({
  email,
  children,
}: {
  email: string | undefined;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="dashboard-play min-h-full bg-warm-canvas text-charcoal-primary">
      <header className="sticky top-0 z-40 bg-card/90 shadow-[var(--shadow-nav)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="/dashboard"
              className="text-base font-semibold tracking-tight text-charcoal-primary"
            >
              Lexi
            </Link>
            <nav className="flex flex-wrap gap-1">
              {links.map(({ href, label }) => {
                const active =
                  href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-200 ease-out ${
                      active
                        ? "bg-secondary-pill text-midnight"
                        : "text-ash hover:bg-stone-surface hover:text-charcoal-primary"
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-[200px] truncate text-xs text-ash sm:inline">
              {email}
            </span>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-full border border-stone-surface bg-card px-3 py-1.5 text-xs font-medium text-graphite shadow-[var(--shadow-inset-stone)] transition hover:bg-stone-surface"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
