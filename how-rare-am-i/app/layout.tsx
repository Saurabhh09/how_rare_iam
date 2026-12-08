import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/navigation/site-header";
import { SiteFooter } from "@/components/navigation/site-footer";
import { DataModeBanner } from "@/components/ui/data-mode-banner";
import { AnalyticsProvider } from "@/components/analytics/analytics-provider";
import { getRuntimeConfig } from "@/lib/config";

const fraunces = localFont({
  src: "../public/fonts/fraunces-latin-var.woff2",
  variable: "--font-fraunces",
  display: "swap",
  weight: "300 700",
  preload: true,
});

const inter = localFont({
  src: "../public/fonts/inter-latin-var.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "300 700",
  preload: true,
});

const plexMono = localFont({
  src: "../public/fonts/plexmono-latin-400.woff2",
  variable: "--font-plex-mono",
  display: "swap",
  weight: "400",
  preload: false,
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "How Rare Am I? — Discover the unusual. Understand the evidence.",
    template: "%s · How Rare Am I?",
  },
  description:
    "A research-backed curiosity experience. Compare your traits with published population research and with other respondents — with every statistic traceable to its source.",
  applicationName: "How Rare Am I?",
  authors: [{ name: "How Rare Am I?" }],
  openGraph: {
    type: "website",
    siteName: "How Rare Am I?",
    title: "How rare are you, really?",
    description:
      "Compare your answers with published research and real respondents. No registration. No invented statistics.",
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: "How rare are you, really?",
    description:
      "Compare your answers with published research and real respondents.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#f6f2e9",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const config = getRuntimeConfig();

  return (
    <html
      lang="en-GB"
      data-scroll-behavior="smooth"
      className={`${fraunces.variable} ${inter.variable} ${plexMono.variable}`}
    >
      <body className="min-h-dvh flex flex-col bg-paper text-ink">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-100 focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
        >
          Skip to content
        </a>
        <DataModeBanner mode={config.dataMode} />
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <Suspense fallback={null}>
          <AnalyticsProvider />
        </Suspense>
      </body>
    </html>
  );
}
