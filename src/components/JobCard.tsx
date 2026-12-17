import Link from "next/link";
import type { JobCard as Job } from "@/lib/data";
import { levelLabel, postedAgo, salaryLabel, timeZoneLabel } from "@/lib/job-seo";
import { CompanyLogo } from "./CompanyLogo";

export function JobCard({ job }: { job: Job }) {
  const pay = salaryLabel(job);
  const zones = timeZoneLabel(job.timeZones);
  return (
    <li className="group relative flex gap-4 rounded-xl border border-stone-200 bg-white p-4 transition hover:border-brand-600 hover:shadow-sm">
      <CompanyLogo name={job.companyName} logo={job.companyLogo} />
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold leading-snug text-stone-900">
          <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-700">
            {job.title}
          </Link>
        </h3>
        <p className="mt-0.5 text-sm text-stone-600">{job.companyName}</p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
          <span className="rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">{job.locationLabel}</span>
          {pay && <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800">{pay}</span>}
          {zones && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-sky-800">{zones}</span>}
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-600">{levelLabel(job.level)}</span>
        </div>
      </div>
      <time dateTime={job.postedAt} className="hidden shrink-0 text-xs text-stone-500 sm:block">
        {postedAgo(job.postedAt)}
      </time>
    </li>
  );
}

export function JobList({ jobs }: { jobs: Job[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {jobs.map((j) => (
        <JobCard key={j.slug} job={j} />
      ))}
    </ul>
  );
}
