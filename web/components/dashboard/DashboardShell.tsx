"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Bookmark,
  Clapperboard,
  Home,
  Layers,
  Menu,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const nav = [
  {
    href: "/dashboard",
    label: "Home",
    Icon: Home,
    match: "exact" as const,
  },
  {
    href: "/dashboard/watch",
    label: "Watch",
    Icon: Clapperboard,
    match: "prefix" as const,
  },
  {
    href: "/dashboard/words",
    label: "Bites",
    Icon: Bookmark,
    match: "prefix" as const,
  },
  {
    href: "/dashboard/decks",
    label: "Decks",
    Icon: Layers,
    match: "prefix" as const,
  },
  {
    href: "/dashboard/profile",
    label: "Profile",
    Icon: UserRound,
    match: "exact" as const,
  },
];

function initials(email: string | undefined) {
  if (!email) return "L";
  const local = email.split("@")[0] ?? "";
  const parts = local.split(/[._+-]+/).filter(Boolean);
  const a = parts[0]?.[0] ?? "L";
  const b = parts[1]?.[0] ?? "";
  return (a + b).toUpperCase();
}

function navActive(pathname: string, href: string, match: "exact" | "prefix") {
  if (match === "exact") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardShell({
  email,
  children,
}: {
  email: string | undefined;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <div className="flex min-h-full bg-ground text-ink md:min-h-screen">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-ink/40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={
          "fixed inset-y-0 left-0 z-50 flex w-[min(17rem,85vw)] flex-col border-r border-line bg-surface transition-transform duration-200 ease-out md:static md:w-[232px] md:translate-x-0 md:shrink-0 " +
          (mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0")
        }
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4 md:h-auto md:flex-col md:items-stretch md:gap-0 md:border-b-0 md:px-3 md:pb-2 md:pt-6">
          <Link
            href="/dashboard"
            className="ml-1 flex items-center gap-2 text-left text-[17px] font-bold tracking-[-0.02em] text-ink no-underline md:ml-4 md:gap-2"
            onClick={() => setMobileOpen(false)}
          >
            <Image
              src="/logo/lexicat_round_icon.png"
              alt=""
              width={32}
              height={32}
              className="h-7 w-7 shrink-0 object-contain md:h-8 md:w-8"
              priority
            />
            <span className="font-lexi text-[28px]">Lexicat</span>
          </Link>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border border-line bg-ground text-ink md:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} strokeWidth={2} aria-hidden />
          </button>
        </div>

        <div className="px-3 pb-2">
          <Link
            href="/dashboard/words"
            className="flex items-center gap-2 rounded-[12px] bg-ground px-3 py-2 text-[13px] font-semibold text-ink-soft no-underline hover:text-ink"
            onClick={() => setMobileOpen(false)}
          >
            <Search size={15} strokeWidth={2.2} aria-hidden />
            Search bites
          </Link>
        </div>

        <nav
          className="flex flex-1 flex-col gap-0.5 px-3"
          aria-label="Dashboard"
        >
          {nav.map(({ href, label, Icon, match }) => {
            const active = navActive(pathname, href, match);
            return (
              <Link
                key={href}
                href={href}
                data-active={active}
                className="gm-sidebar-link"
                onClick={() => setMobileOpen(false)}
              >
                <span className="gm-sidebar-link-icon" aria-hidden>
                  <Icon size={18} strokeWidth={2.2} />
                </span>
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-line p-3 text-left">
          <div className="flex items-center gap-2 px-1 py-1">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cobalt text-[11px] font-bold text-white">
              {initials(email)}
            </span>
            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">
              {email ?? "Lexicat"}
            </p>
          </div>
          <form action="/auth/signout" method="post" className="mt-1">
            <button
              type="submit"
              className="w-full rounded-[10px] px-2 py-1.5 text-left text-[13px] font-semibold text-ink-soft hover:bg-ground hover:text-ink"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-h-full min-w-0 flex-1 flex-col md:min-h-screen">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4 md:hidden">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border border-line bg-ground text-ink"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} strokeWidth={2} aria-hidden />
          </button>
          <span className="font-display text-[18px] font-extrabold tracking-[-0.03em] text-ink">
            Lexicat
          </span>
        </header>

        <main className="flex-1 text-left">
          <div className="mx-auto w-full max-w-[1080px] px-4 py-8 sm:px-8 sm:py-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
