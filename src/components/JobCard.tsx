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
    <li className="group relative flex min-w-0 gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition sm:gap-4 sm:p-5 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-slate-200/60">
      <CompanyLogo name={job.companyName} logo={job.companyLogo} size={44} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">{job.companyName}</p>
            <h3 className="mt-0.5 text-[15px] font-semibold leading-snug text-slate-900 sm:text-[17px]">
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
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12.5px] sm:mt-3 sm:gap-2 sm:text-[13px]">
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
    <li className="group relative flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 transition sm:p-5 hover:border-slate-300 hover:shadow-[0_12px_32px_-16px_rgba(15,23,42,0.25)]">
      <div className="flex items-center gap-3">
        <CompanyLogo name={job.companyName} logo={job.companyLogo} size={36} />
        <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-500 sm:text-sm">{job.companyName}</p>
        {isFresh(job.postedAt) && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-700">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
            New
          </span>
        )}
        {/* On a phone the date sits up here and the footer row is left out, so a card stays short. */}
        <time dateTime={job.postedAt} className="shrink-0 text-[12px] text-slate-400 sm:hidden">
          {postedAgo(job.postedAt)}
        </time>
      </div>
      <h3 className="mt-3 line-clamp-2 text-[15px] sm:mt-4 font-semibold leading-snug text-slate-900">
        <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">
          {job.title}
        </Link>
      </h3>
      <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-slate-500 sm:mt-2">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M12 21s-7-6.1-7-11a7 7 0 1 1 14 0c0 4.9-7 11-7 11z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        <span className="truncate">{job.locationLabel}</span>
      </p>
      <p className="mt-0.5 text-[13px] text-slate-400 sm:mt-1">
        {levelLabel(job.level)}
        {zones ? ` · ${zones}` : ""}
      </p>
      {pay && <p className="mt-2 text-[14px] font-semibold tabular-nums text-slate-900 sm:mt-3 sm:text-[15px]">{pay}</p>}
      <div className="mt-auto hidden pt-4 sm:block">
        <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-4">
          <time dateTime={job.postedAt} className="text-[13px] text-slate-400">
            {postedAgo(job.postedAt)}
          </time>
          <span aria-hidden className="apply-btn">
            Apply <span>→</span>
          </span>
        </div>
      </div>
    </li>
  );
}

export function JobGrid({ jobs }: { jobs: Job[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
      {jobs.map((j) => (
        <JobTile key={j.slug} job={j} />
      ))}
    </ul>
  );
}
