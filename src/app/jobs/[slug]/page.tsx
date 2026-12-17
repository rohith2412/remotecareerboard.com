import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Description } from "@/components/Description";
import { JobList } from "@/components/JobCard";
import { SaveButton } from "@/components/SaveButton";
import { Container } from "@/components/ui";
import { getJob, relatedJobs } from "@/lib/data";
import { jobPostingJsonLd, jobSeoDescription, jobSeoTitle, jsonLdString, levelLabel, postedAgo, regionNames, salaryLabel, timeZoneLabel } from "@/lib/job-seo";
import { ROLE_BY_SLUG } from "@/lib/roles";

export const revalidate = 3600;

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
    openGraph: { title: jobSeoTitle(job), description: jobSeoDescription(job), type: "website" },
  };
}

function Fact({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-base" aria-hidden>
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
    <a href={job.applyUrl} rel="nofollow noopener" target="_blank" className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3.5 font-semibold text-white shadow-sm transition hover:bg-brand-700">
      Apply now
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <path d="M7 17 17 7M8 7h9v9" />
      </svg>
    </a>
  );
  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jobPostingJsonLd(job)) }} />

      <section className="border-b border-slate-200 bg-white">
        <Container className="py-8 sm:py-10">
          <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-slate-500" aria-label="Breadcrumb">
            <Link href="/jobs" className="hover:text-brand-700">Remote jobs</Link>
            {role && (
              <>
                <span className="text-slate-300">/</span>
                <Link href={`/remote/${role.slug}`} className="hover:text-brand-700">{role.label}</Link>
              </>
            )}
          </nav>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <CompanyLogo name={job.companyName} logo={job.companyLogo} size={72} />
            <div className="min-w-0 flex-1">
              <Link href={`/companies/${job.companySlug}`} className="font-semibold text-brand-700 hover:text-brand-800">
                {job.companyName}
              </Link>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{job.title}</h1>
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <span className="rounded-lg bg-slate-100 px-3 py-1.5 font-medium text-slate-700">📍 {job.locationLabel}</span>
                {pay && <span className="rounded-lg bg-brand-50 px-3 py-1.5 font-semibold text-brand-800">{pay}{job.salaryCurrency === "CAD" ? " CAD" : ""}</span>}
                {zones && <span className="rounded-lg bg-sky-50 px-3 py-1.5 font-medium text-sky-800">🕘 {zones}</span>}
                <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-600">{levelLabel(job.level)}</span>
                <span className="rounded-lg px-3 py-1.5 text-slate-500">Posted {postedAgo(job.postedAt).toLowerCase()}</span>
              </div>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-52">
              {apply}
              <SaveButton slug={job.slug} />
            </div>
          </div>
        </Container>
      </section>

      <Container className="grid gap-8 py-10 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 sm:p-9">
          <h2 className="mb-5 text-xl font-bold text-slate-900">About the role</h2>
          {job.description ? <Description text={job.description} /> : <p className="text-slate-600">The full description is on {job.companyName}&apos;s site.</p>}
          <div className="mt-8 border-t border-slate-100 pt-6 sm:max-w-xs">{apply}</div>
        </div>
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="mb-5 font-bold text-slate-900">Job details</h2>
            <dl className="space-y-4">
              <Fact icon="🌎" label="Work from">{where}</Fact>
              <Fact icon="🕘" label="Time zone">{zones || "Any US or Canada time zone"}</Fact>
              {pay && <Fact icon="💵" label="Salary">{pay}{job.salaryCurrency === "CAD" ? " (CAD)" : ""}</Fact>}
              <Fact icon="📈" label="Experience">{levelLabel(job.level)}</Fact>
              {job.employmentType && <Fact icon="🗂️" label="Type">{job.employmentType}</Fact>}
              {job.department && <Fact icon="👥" label="Team">{job.department}</Fact>}
            </dl>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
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
          <h2 className="mb-5 text-2xl font-bold tracking-tight text-slate-900">Similar remote jobs</h2>
          <JobList jobs={related} />
        </Container>
      )}
    </article>
  );
}
