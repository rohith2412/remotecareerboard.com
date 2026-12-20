"use client";

import Link from "next/link";
import { Container, Logo } from "@/components/ui";
import { TRAP_PATH } from "@/lib/firewall/trap";
import { SITE_NAME } from "@/lib/site";

const FOOTER_ROLES = [
  ["software-engineer", "Software Engineer"],
  ["product-manager", "Product Manager"],
  ["designer", "Designer"],
  ["data-scientist", "Data Scientist"],
  ["customer-support", "Customer Support"],
  ["sales", "Sales"],
  ["marketing", "Marketing"],
];

// A client component so its markup isn't repeated in the data stored beside every saved page; it's still in the HTML.
export function SiteFooter({ places, year }: { places: [string, string][]; year: number }) {
  return (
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
            {places.map(([slug, label]) => (
              <li key={slug}>
                <Link href={`/remote/${slug}`} className="hover:text-white">{label}</Link>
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
          <p>© {year} {SITE_NAME}. You apply on each company&apos;s own site.</p>
          <p>Made for remote workers in the US and Canada.</p>
        </Container>
      </div>
      {/* The firewall's bot trap: hidden from people, forbidden to crawlers by robots.txt. */}
      <a href={TRAP_PATH} rel="nofollow" tabIndex={-1} aria-hidden="true" style={{ display: "none" }}>
        All jobs
      </a>
    </footer>
  );
}
