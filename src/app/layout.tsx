import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { COUNTRY_PAGES, TZ_PAGES } from "@/lib/landings";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: ${SITE_TAGLINE}`, template: `%s | ${SITE_NAME}` },
  description: "Remote jobs you can do from the US or Canada, read straight from company career pages and updated every hour. Filter by country, time zone, role, level and salary.",
  openGraph: { siteName: SITE_NAME, type: "website" },
  twitter: { card: "summary_large_image" },
};

// The footer's links by place, worked out here so the browser's code doesn't load every list page's settings.
const FOOTER_PLACES: [string, string][] = [
  ...Object.entries(COUNTRY_PAGES).map(([slug, c]): [string, string] => [slug, `Remote jobs in ${c.country === "CA" ? "Canada" : "the USA"}`]),
  ...Object.entries(TZ_PAGES)
    .filter(([, t]) => t.tz !== "AT")
    .map(([slug, t]): [string, string] => [slug, `${t.name} jobs`]),
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <div aria-hidden className="route-progress" />
        <SiteHeader />

        <main className="flex-1">{children}</main>

        <SiteFooter places={FOOTER_PLACES} year={new Date().getFullYear()} />
        <Analytics />
      </body>
    </html>
  );
}
