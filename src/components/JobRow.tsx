"use client";

import Link from "next/link";
import { CompanyLogo } from "./CompanyLogo";
import { StarIcon } from "./icons";

// What a job card shows, ready to print: labels and "3 days ago" are worked out on the server (jobRow in JobCard.tsx).
export type JobRowData = { slug: string; title: string; company: string; logo: string; location: string; pay: string; zones: string; level: string; fresh: boolean; postedAt: string; ago: string };

// A job card. A client component so its markup isn't repeated in the data stored beside every saved page (Vercel bills
// each by size); it's in the page's HTML all the same.
export function JobRow({ slug, title, company, logo, location, pay, zones, level, fresh, postedAt, ago, saved }: JobRowData & { saved?: boolean }) {
  return (
    <li className="group relative flex min-w-0 gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition sm:gap-4 sm:p-5 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-slate-200/60">
      <CompanyLogo name={company} logo={logo} size={44} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">{company}</p>
            <h3 className="mt-0.5 text-[15px] font-semibold leading-snug text-slate-900 sm:text-[17px]">
              <Link href={`/jobs/${slug}`} className="after:absolute after:inset-0 group-hover:text-brand-700">
                {title}
              </Link>
            </h3>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {fresh && <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">New</span>}
            {saved && <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600"><StarIcon filled className="h-3.5 w-3.5" />Saved</span>}
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12.5px] sm:mt-3 sm:gap-2 sm:text-[13px]">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 21s-7-6.1-7-11a7 7 0 1 1 14 0c0 4.9-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            {location}
          </span>
          {pay && <span className="rounded-lg bg-brand-50 px-2.5 py-1 font-semibold text-brand-800">{pay}</span>}
          {zones && <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-medium text-sky-800">{zones}</span>}
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600">{level}</span>
          <time dateTime={postedAt} className="ml-auto text-slate-400">
            {ago}
          </time>
        </div>
      </div>
    </li>
  );
}
