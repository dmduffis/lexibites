"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Props = {
  displayName: string;
};

function navActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardNav({ displayName }: Props) {
  const pathname = usePathname();
  const links = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/dashboard/words", label: "Words" },
    { href: "/dashboard/decks", label: "Decks" },
  ] as const;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--lb-border)] bg-[var(--lb-surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-[var(--foreground)]">
          <span className="text-[var(--lb-indigo)]" aria-hidden>
            ◆
          </span>
          Lexi
        </Link>

        <nav className="flex flex-1 flex-wrap items-center justify-center gap-1 sm:justify-start sm:pl-8">
          {links.map(({ href, label }) => {
            const active = navActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={
                  active
                    ? "rounded-full px-4 py-2 text-sm font-semibold text-[var(--lb-indigo-text)] underline decoration-[var(--lb-indigo)] decoration-2 underline-offset-8"
                    : "rounded-full px-4 py-2 text-sm font-medium text-[var(--lb-muted)] hover:text-[var(--foreground)]"
                }
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden max-w-[12rem] truncate text-sm text-[var(--lb-muted)] sm:inline" title={displayName}>
            {displayName}
          </span>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="lb-btn-secondary text-sm py-2 px-4"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
