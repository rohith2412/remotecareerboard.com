import Link from "next/link";
import type { JobCard as Job } from "@/lib/data";
import { isFresh, levelLabel, postedAgo, salaryLabel, timeZoneLabel } from "@/lib/job-seo";
import { CompanyLogo } from "./CompanyLogo";
import { StarIcon } from "./icons";

export function JobCard({ job, saved }: { job: Job; saved?: boolean }) {
  const pay = salaryLabel(job);
  const zones = timeZoneLabel(job.timeZones);
  const fresh = isFresh(job.postedAt);
  return (
    <li className="group relative flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-slate-200/60">
      <CompanyLogo name={job.companyName} logo={job.companyLogo} size={52} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">{job.companyName}</p>
            <h3 className="mt-0.5 text-[17px] font-semibold leading-snug text-slate-900">
              <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-700">
                {job.title}
              </Link>
            </h3>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {fresh && <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">New</span>}
            {saved && <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600"><StarIcon filled className="h-3.5 w-3.5" />Saved</span>}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 21s-7-6.1-7-11a7 7 0 1 1 14 0c0 4.9-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            {job.locationLabel}
          </span>
          {pay && <span className="rounded-lg bg-brand-50 px-2.5 py-1 font-semibold text-brand-800">{pay}</span>}
          {zones && <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-medium text-sky-800">{zones}</span>}
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600">{levelLabel(job.level)}</span>
          <time dateTime={job.postedAt} className="ml-auto text-slate-400">
            {postedAgo(job.postedAt)}
          </time>
        </div>
      </div>
    </li>
  );
}

export function JobList({ jobs, savedSlugs }: { jobs: Job[]; savedSlugs?: Set<string> }) {
  return (
    <ul className="flex flex-col gap-3">
      {jobs.map((j) => (
        <JobCard key={j.slug} job={j} saved={savedSlugs?.has(j.slug)} />
      ))}
    </ul>
  );
}

// The search page's card: a tile in a grid, the whole tile a link to the job.
export function JobTile({ job }: { job: Job }) {
  const pay = salaryLabel(job);
  const zones = timeZoneLabel(job.timeZones);
  return (
    <li className="group relative flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-[0_12px_32px_-16px_rgba(15,23,42,0.25)]">
      <div className="flex items-center gap-3">
        <CompanyLogo name={job.companyName} logo={job.companyLogo} size={40} />
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-500">{job.companyName}</p>
        {isFresh(job.postedAt) && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-700">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
            New
          </span>
        )}
      </div>
      <h3 className="mt-4 line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900">
        <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">
          {job.title}
        </Link>
      </h3>
      <p className="mt-2 flex items-center gap-1.5 text-[13px] text-slate-500">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M12 21s-7-6.1-7-11a7 7 0 1 1 14 0c0 4.9-7 11-7 11z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        <span className="truncate">{job.locationLabel}</span>
      </p>
      <p className="mt-1 text-[13px] text-slate-400">
        {levelLabel(job.level)}
        {zones ? ` · ${zones}` : ""}
      </p>
      {pay && <p className="mt-3 text-[15px] font-semibold tabular-nums text-slate-900">{pay}</p>}
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-4">
          <time dateTime={job.postedAt} className="text-[13px] text-slate-400">
            {postedAgo(job.postedAt)}
          </time>
          {/* Sits above the tile's own link so it gets its own hover; same address, so kept out of the tab order. */}
          <Link href={`/jobs/${job.slug}`} tabIndex={-1} aria-hidden className="apply-btn relative z-10">
            <span>
              Apply <span aria-hidden>→</span>
            </span>
            <span>
              Let&apos;s go <span aria-hidden>↗</span>
            </span>
          </Link>
        </div>
      </div>
    </li>
  );
}

export function JobGrid({ jobs }: { jobs: Job[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {jobs.map((j) => (
        <JobTile key={j.slug} job={j} />
      ))}
    </ul>
  );
}
