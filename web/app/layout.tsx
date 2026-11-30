import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter, Noto_Sans_JP } from "next/font/google";
import { PostOAuthRedirect } from "@/components/auth/PostOAuthRedirect";
import { implicitOAuthBootstrapInlineScript } from "@/lib/oauthImplicitBootstrap";
import Script from "next/script";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["600", "800"],
  display: "swap",
});

const jp = Noto_Sans_JP({
  variable: "--font-jp",
  weight: ["500", "700"],
  preload: false,
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lexicat: learn languages from what you watch",
  description:
    "Sign in, manage saved words, and complete email magic links for the Lexicat extension.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${display.variable} ${jp.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-ground font-sans text-ink">
        <Script
          id="lexi-implicit-oauth-bootstrap"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: implicitOAuthBootstrapInlineScript(),
          }}
        />
        <PostOAuthRedirect />
        {children}
      </body>
    </html>
  );
}
