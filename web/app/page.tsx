import Image from "next/image";
import Link from "next/link";

const chromeStoreHref =
  process.env.NEXT_PUBLIC_CHROME_WEB_STORE_URL ??
  "https://chrome.google.com/webstore/detail/dpdlacigchjdlbofpnljmfmealolokbm";

export default function Home() {
  return (
    <div className="relative flex min-h-full flex-1 flex-col overflow-hidden bg-ground">
      <header className="relative z-20 flex w-full shrink-0 justify-end gap-5 px-6 pt-6 sm:gap-6 sm:px-10 sm:pt-8">
        <Link href="/login" className="gm-link text-[15px]">
          Sign in
        </Link>
        <Link href="/dashboard" className="gm-link text-[15px]">
          Your words
        </Link>
      </header>

      <div className="relative flex flex-1 flex-col items-center justify-center px-6 py-12 sm:py-16">
        <div
          className="pointer-events-none absolute -right-16 top-16 h-56 w-56 rounded-full bg-cobalt-tint"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute bottom-16 left-6 h-28 w-28 rounded-full bg-lime/80"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute top-1/3 left-[18%] h-16 w-16 rounded-full bg-coral-tint"
          aria-hidden
        />

        <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
          <div className="flex items-center justify-center gap-2 pb-3 sm:pb-4">
            <Image
              src="/logo/lexicat_round_icon.png"
              alt=""
              width={56}
              height={56}
              className="h-14 w-14 shrink-0 object-contain"
              priority
            />
            <span className="font-lexi text-[32px] leading-none text-ink sm:text-[40px]">
              Lexicat
            </span>
          </div>
          <h1 className="gm-heading-lg mt-2 w-full max-w-xl">
            Learn from the shows you love
          </h1>
          <p className="mt-5 w-full max-w-lg text-[18px] leading-snug text-ink-soft sm:text-[20px]">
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
