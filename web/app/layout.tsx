import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { PostOAuthRedirect } from "@/components/auth/PostOAuthRedirect";
import { implicitOAuthBootstrapInlineScript } from "@/lib/oauthImplicitBootstrap";
import Script from "next/script";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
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
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <head>
        <link
          href="https://api.fontshare.com/v2/css?f[]=bevellier@400,500,600,700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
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
