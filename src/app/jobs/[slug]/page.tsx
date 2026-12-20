import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Description } from "@/components/Description";
import { JobList } from "@/components/JobCard";
import { SaveButton } from "@/components/SaveButton";
import { BadgeIcon, ClockIcon, DollarIcon, LaptopIcon, LevelIcon, PinIcon, SunsetIcon, TeamIcon } from "@/components/icons";
import { Container } from "@/components/ui";
import { getJob, relatedJobs } from "@/lib/data";
import { jobPostingJsonLd, jobSeoDescription, jobSeoTitle, jobShareTitle, jsonLdString, levelLabel, postedAgo, regionNames, salaryLabel, timeZoneLabel } from "@/lib/job-seo";
import { ROLE_BY_SLUG } from "@/lib/roles";
import { breadcrumbJsonLd } from "@/lib/site";

// A job page is saved for a day: whatever changes it (closing, reopening, its description arriving) refreshes it at
// once (refreshJobPages), so a shorter time would only rebuild unchanged pages for every crawl.
export const revalidate = 86400;

// Pages are built on first visit and cached; the scraper refreshes them when jobs change.
export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = await getJob((await params).slug);
  if (!job || job.closed) return { title: "Job closed", robots: { index: false } };
  return {
    title: jobSeoTitle(job),
    description: jobSeoDescription(job),
    alternates: { canonical: `/jobs/${job.slug}` },
    openGraph: { title: jobShareTitle(job), description: jobSeoDescription(job), type: "website", siteName: "Remote Career Board" },
  };
}

function Fact({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm" aria-hidden>
        {icon}
      </span>
      <div>
        <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
        <dd className="mt-0.5 text-sm font-semibold text-slate-900">{children}</dd>
      </div>
    </div>
  );
}

export default async function JobPage({ params }: Props) {
  const job = await getJob((await params).slug);
  // A closed job's page is gone (404), and it has left the sitemap.
  if (!job || job.closed) notFound();
  const related = await relatedJobs(job);
  const pay = salaryLabel(job);
  const zones = timeZoneLabel(job.timeZones);
  const where = job.regions.length ? regionNames(job.regions).join(", ") : job.countries.map((c) => (c === "CA" ? "Anywhere in Canada" : "Anywhere in the US")).join(" or ");
  const role = job.roles.map((r) => ROLE_BY_SLUG.get(r)).find(Boolean);
  const apply = (
    <a href={job.applyUrl} rel="nofollow noopener" target="_blank" className="apply-btn apply-btn-lg">
      Apply now <span aria-hidden>→</span>
    </a>
  );
  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jobPostingJsonLd(job)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbJsonLd([["Remote jobs", "/jobs"], ...(role ? [[role.label, `/remote/${role.slug}`] as [string, string]] : []), [job.title, `/jobs/${job.slug}`]])) }} />

      <section className="border-b border-slate-200 bg-white">
        <Container className="py-6 sm:py-10">
          <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-sm text-slate-500" aria-label="Breadcrumb">
            <Link href="/jobs" className="hover:text-brand-700">Remote jobs</Link>
            {role && (
              <>
                <span className="text-slate-300">/</span>
                <Link href={`/remote/${role.slug}`} className="hover:text-brand-700">{role.label}</Link>
              </>
            )}
          </nav>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
            {/* A phone shows a small logo beside the company's name instead of a big one above it. */}
            <div className="hidden shrink-0 sm:block">
              <CompanyLogo name={job.companyName} logo={job.companyLogo} size={72} />
            </div>
            <div className="min-w-0 flex-1">
              <Link href={`/companies/${job.companySlug}`} className="inline-flex items-center gap-2.5 font-semibold text-brand-700 hover:text-brand-800">
                <span className="shrink-0 sm:hidden">
                  <CompanyLogo name={job.companyName} logo={job.companyLogo} size={32} />
                </span>
                {job.companyName}
              </Link>
              <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:mt-1 sm:text-4xl">{job.title}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px] sm:mt-4 sm:gap-2 sm:text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 sm:px-3 sm:py-1.5"><PinIcon className="h-3.5 w-3.5 text-slate-500" />{job.locationLabel}</span>
                {pay && <span className="rounded-lg bg-brand-50 px-2.5 py-1 font-semibold text-brand-800 sm:px-3 sm:py-1.5">{pay}{job.salaryCurrency === "CAD" ? " CAD" : ""}</span>}
                {zones && <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1 font-medium text-sky-800 sm:px-3 sm:py-1.5"><ClockIcon className="h-3.5 w-3.5" />{zones}</span>}
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600 sm:px-3 sm:py-1.5">{levelLabel(job.level)}</span>
              </div>
              <p className="mt-2.5 text-[13px] text-slate-500 sm:mt-3 sm:text-sm">Posted {postedAgo(job.postedAt).toLowerCase()}</p>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-52">
              {apply}
              <SaveButton slug={job.slug} />
            </div>
          </div>
        </Container>
      </section>

      <Container className="grid grid-cols-1 gap-6 py-6 sm:gap-8 sm:py-10 lg:grid-cols-[1fr_320px]">
        {/* Edge to edge on a phone, so the text gets the whole width. */}
        <div className="-mx-4 min-w-0 border-y border-slate-200 bg-white px-4 py-6 sm:mx-0 sm:rounded-2xl sm:border sm:p-9">
          <h2 className="mb-4 text-lg font-bold text-slate-900 sm:mb-5 sm:text-xl">About the role</h2>
          {job.description ? <Description text={job.description} /> : <p className="text-slate-600">The full description is on {job.companyName}&apos;s site.</p>}
          <div className="mt-8 border-t border-slate-100 pt-6 sm:max-w-xs">{apply}</div>
        </div>
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="mb-5 font-bold text-slate-900">Job details</h2>
            <dl className="space-y-4">
              <Fact icon={<LaptopIcon />} label="Work from">{where}</Fact>
              <Fact icon={<SunsetIcon />} label="Time zone">{zones || "Any US or Canada time zone"}</Fact>
              {pay && <Fact icon={<DollarIcon />} label="Salary">{pay}{job.salaryCurrency === "CAD" ? " (CAD)" : ""}</Fact>}
              <Fact icon={<LevelIcon />} label="Experience">{levelLabel(job.level)}</Fact>
              {job.employmentType && <Fact icon={<BadgeIcon />} label="Type">{job.employmentType}</Fact>}
              {job.department && <Fact icon={<TeamIcon />} label="Team">{job.department}</Fact>}
            </dl>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <CompanyLogo name={job.companyName} logo={job.companyLogo} size={44} />
              <div>
                <div className="font-bold text-slate-900">{job.companyName}</div>
                {job.companyDomain && <div className="text-sm text-slate-500">{job.companyDomain}</div>}
              </div>
            </div>
            <Link href={`/companies/${job.companySlug}`} className="mt-4 block rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700">
              See all {job.companyName} remote jobs
            </Link>
            <p className="mt-4 text-xs leading-relaxed text-slate-400">
              From {job.companyName}&apos;s job board ({job.source}), last checked {postedAgo(job.lastSeenAt).toLowerCase()}. This page closes when the job does.
            </p>
          </div>
        </aside>
      </Container>

      {related.length > 0 && (
        <Container className="pb-4">
          <h2 className="mb-4 text-xl font-bold tracking-tight text-slate-900 sm:mb-5 sm:text-2xl">Similar remote jobs</h2>
          <JobList jobs={related} />
        </Container>
      )}
    </article>
  );
}
