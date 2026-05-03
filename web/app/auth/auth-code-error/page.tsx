import Link from "next/link";

export default function AuthCodeErrorPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-6 bg-light-linen px-6 py-12">
      <h1 className="gm-heading text-[28px] leading-[1.2] tracking-[-0.02em]">
        Sign-in link issue
      </h1>
      <p className="text-[16px] leading-[1.4] tracking-[-0.32px] text-pitch-black">
        That confirmation link is invalid or expired. Request a new link from
        the login page.
      </p>
      <Link href="/login" className="gm-btn-primary w-fit">
        Back to login
      </Link>
    </div>
  );
}
