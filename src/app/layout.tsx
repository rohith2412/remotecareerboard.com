import type { Metadata } from "next";
import Link from "next/link";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SiteHeader } from "@/components/SiteHeader";
import { Container, Logo } from "@/components/ui";
import { TRAP_PATH } from "@/lib/firewall/trap";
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

const FOOTER_ROLES = [
  ["software-engineer", "Software Engineer"],
  ["product-manager", "Product Manager"],
  ["designer", "Designer"],
  ["data-scientist", "Data Scientist"],
  ["customer-support", "Customer Support"],
  ["sales", "Sales"],
  ["marketing", "Marketing"],
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <div aria-hidden className="route-progress" />
        <SiteHeader />

        <main className="flex-1">{children}</main>

        <footer className="mt-20 bg-slate-950 text-slate-400">
          <Container wide className="grid grid-cols-1 gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-1">
              <Logo dark />
              <p className="mt-4 text-sm leading-relaxed">
                Remote jobs open to people in the US and Canada, read straight from companies&apos; own career pages and updated every hour.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Jobs by role</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {FOOTER_ROLES.map(([slug, label]) => (
                  <li key={slug}>
                    <Link href={`/remote/${slug}`} className="hover:text-white">Remote {label} jobs</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Jobs by location</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {Object.entries(COUNTRY_PAGES).map(([slug, c]) => (
                  <li key={slug}>
                    <Link href={`/remote/${slug}`} className="hover:text-white">Remote jobs in {c.country === "CA" ? "Canada" : "the USA"}</Link>
                  </li>
                ))}
                {Object.entries(TZ_PAGES)
                  .filter(([, t]) => t.tz !== "AT")
                  .map(([slug, t]) => (
                    <li key={slug}>
                      <Link href={`/remote/${slug}`} className="hover:text-white">{t.name} jobs</Link>
                    </li>
                  ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">{SITE_NAME}</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link href="/jobs" className="hover:text-white">All remote jobs</Link></li>
                <li><Link href="/companies" className="hover:text-white">Companies hiring</Link></li>
                <li><Link href="/about" className="hover:text-white">About</Link></li>
              </ul>
            </div>
          </Container>
          <div className="border-t border-white/10">
            <Container wide className="flex flex-col gap-2 py-6 text-xs sm:flex-row sm:justify-between">
              <p>© {new Date().getFullYear()} {SITE_NAME}. You apply on each company&apos;s own site.</p>
              <p>Made for remote workers in the US and Canada.</p>
            </Container>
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
