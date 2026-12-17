import type { Metadata } from "next";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { TRAP_PATH } from "@/lib/firewall/trap";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: ${SITE_TAGLINE}`, template: `%s | ${SITE_NAME}` },
  description: "Remote jobs you can do from the US or Canada, read straight from company career pages and updated every hour. Filter by country, time zone, role, level and salary.",
  openGraph: { siteName: SITE_NAME, type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="text-lg font-bold tracking-tight text-stone-900">
              <span className="text-brand-600">●</span> {SITE_NAME}
            </Link>
            <nav className="flex items-center gap-4 text-sm text-stone-600">
              <Link href="/jobs" className="hover:text-brand-700">All jobs</Link>
              <Link href="/remote/usa" className="hidden hover:text-brand-700 sm:inline">USA</Link>
              <Link href="/remote/canada" className="hidden hover:text-brand-700 sm:inline">Canada</Link>
              <Link href="/companies" className="hover:text-brand-700">Companies</Link>
              <Link href="/login" prefetch={false} rel="nofollow" className="rounded-lg border border-stone-300 px-2.5 py-0.5 hover:border-brand-600 hover:text-brand-700">Log in</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        <footer className="border-t border-stone-200 bg-white">
          <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-3 px-4 py-6 text-sm text-stone-500">
            <p>
              {SITE_NAME}: remote jobs open in the US and Canada, from companies&apos; own career pages.
            </p>
            <div className="flex gap-4">
              <Link href="/about" className="hover:text-stone-800">About</Link>
              <Link href="/companies" className="hover:text-stone-800">Companies</Link>
            </div>
          </div>
          {/* The firewall's bot trap: hidden from people, forbidden to crawlers by robots.txt. */}
          <a href={TRAP_PATH} rel="nofollow" tabIndex={-1} aria-hidden="true" style={{ display: "none" }}>
            All jobs
          </a>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
