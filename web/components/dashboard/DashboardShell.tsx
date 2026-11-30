"use client";

import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Card2Icon,
  DashboardIcon,
  ListIcon,
  PlayIcon,
  UserIcon,
} from "react-doodle-icons";

const nav = [
  {
    href: "/dashboard",
    label: "Overview",
    Icon: DashboardIcon,
    match: "exact" as const,
  },
  {
    href: "/dashboard/watch",
    label: "Watch",
    Icon: PlayIcon,
    match: "prefix" as const,
  },
  {
    href: "/dashboard/words",
    label: "Saved words",
    Icon: ListIcon,
    match: "prefix" as const,
  },
  {
    href: "/dashboard/decks",
    label: "Decks",
    Icon: Card2Icon,
    match: "prefix" as const,
  },
  {
    href: "/dashboard/profile",
    label: "Profile",
    Icon: UserIcon,
    match: "exact" as const,
  },
];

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
    <div className="flex min-h-full bg-light-linen text-pitch-black md:min-h-screen">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-pitch-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={
          "fixed inset-y-0 left-0 z-50 flex w-[min(17rem,85vw)] flex-col border-r border-graphite-border bg-light-linen transition-transform duration-200 ease-out md:static md:w-56 md:translate-x-0 md:shrink-0 " +
          (mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0")
        }
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-graphite-border px-4 md:h-auto md:flex-col md:items-stretch md:gap-0 md:border-b-0 md:px-3 md:pb-2 md:pt-6">
          <Link
            href="/dashboard"
            className="ml-1 flex items-center gap-2 text-left text-[17px] font-bold tracking-[-0.02em] text-pitch-black no-underline md:ml-4 md:gap-2"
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-graphite-border bg-marketplace-gray text-pitch-black md:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} strokeWidth={2} aria-hidden />
          </button>
        </div>

        <nav
          className="flex flex-1 flex-col gap-0.5 p-3 md:px-3 md:pt-2"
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
                  <Icon size={20} />
                </span>
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-graphite-border p-4 text-left">
          {email ? (
            <p className="mb-3 truncate text-[13px] leading-snug text-graphite-border">
              {email}
            </p>
          ) : null}
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="gm-btn-outline-pill w-full text-[14px]"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-h-full min-w-0 flex-1 flex-col md:min-h-screen">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-graphite-border bg-light-linen px-4 md:hidden">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-graphite-border bg-marketplace-gray text-pitch-black"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} strokeWidth={2} aria-hidden />
          </button>
          <span className="text-[15px] font-semibold text-pitch-black">
            Dashboard
          </span>
        </header>

        <main className="flex-1 text-left">
          <div className="w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
