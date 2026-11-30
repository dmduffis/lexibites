import Image from "next/image";
import Link from "next/link";

const chromeStoreHref =
  process.env.NEXT_PUBLIC_CHROME_WEB_STORE_URL ??
  "https://chrome.google.com/webstore/detail/dpdlacigchjdlbofpnljmfmealolokbm";

export default function Home() {
  return (
    <div className="relative flex min-h-full flex-1 flex-col overflow-hidden bg-light-linen">
      <header className="relative z-20 flex w-full shrink-0 justify-end gap-5 px-6 pt-6 sm:gap-6 sm:px-10 sm:pt-8">
        <Link href="/login" className="gm-link text-[15px] font-medium">
          Sign in
        </Link>
        <Link href="/dashboard" className="gm-link text-[15px] font-medium">
          Your words
        </Link>
      </header>

      <div className="relative flex flex-1 flex-col items-center justify-center px-6 py-12 sm:py-16">
        {/* Decorative accents only (not for interactive states) */}
        <div
          className="pointer-events-none absolute -right-8 top-24 h-40 w-40 rounded-full border-2 border-pitch-black bg-creator-pink opacity-90"
          style={{ transform: "rotate(-12deg)" }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute bottom-32 left-8 h-24 w-24 rounded-full bg-sunshine-yellow"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute top-1/3 left-1/4 h-16 w-16 rounded-full border border-pitch-black bg-lime-glow"
          aria-hidden
        />

        <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
          <div className="flex items-center justify-center gap-1 pb-3 sm:gap-1.5 sm:pb-4">
            <Image
              src="/logo/lexicat_round_icon.png"
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 object-contain sm:h-11 sm:w-11"
              priority
            />
            <span className="font-lexi text-[32px] font-semibold leading-none tracking-[-0.02em] text-pitch-black sm:text-[36px]">
              Lexicat
            </span>
          </div>
          <h1 className="gm-heading-lg mt-0 w-full max-w-xl">
            Learn from the shows you love
          </h1>
          <p className="mt-6 w-full max-w-lg text-[20px] leading-[1.33] tracking-[-0.34px] text-pitch-black">
            With Lexi by your side, subtitles become a playful way to pick up
            words and phrases as you watch.
          </p>
          <div className="mt-12">
            <a
              href={chromeStoreHref}
              target="_blank"
              rel="noopener noreferrer"
              className="gm-btn-primary inline-flex"
            >
              Download for Chrome
            </a>
          </div>
        </main>
      </div>
    </div>
  );
}
