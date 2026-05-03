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
    <div className="min-h-full bg-light-linen text-pitch-black">
      <header className="sticky top-0 z-40 border-b border-graphite-border bg-light-linen">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3 sm:gap-6">
            <Link
              href="/dashboard"
              className="text-[15px] font-bold tracking-[-0.02em] text-pitch-black no-underline"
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
                    data-active={active}
                    className="gm-nav-link"
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-[220px] truncate text-[14px] leading-[1.43] text-graphite-border sm:inline">
              {email}
            </span>
            <form action="/auth/signout" method="post">
              <button type="submit" className="gm-btn-outline-pill text-[14px]">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">{children}</main>
    </div>
  );
}
