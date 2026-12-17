import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Description } from "@/components/Description";
import { JobList } from "@/components/JobCard";
import { getJob, relatedJobs } from "@/lib/data";
import { jobPostingJsonLd, jobSeoDescription, jobSeoTitle, jsonLdString, levelLabel, postedAgo, regionNames, salaryLabel, timeZoneLabel } from "@/lib/job-seo";
import { ROLE_BY_SLUG } from "@/lib/roles";

export const revalidate = 3600;

// Pages are built on first visit and cached; the hourly scraper refreshes them when jobs change.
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

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-stone-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-stone-900">{children}</dd>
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
  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jobPostingJsonLd(job)) }} />
      <nav className="mb-4 text-sm text-stone-500" aria-label="Breadcrumb">
        <Link href="/jobs" className="hover:text-brand-700">Remote jobs</Link>
        {role && (
          <>
            {" / "}
            <Link href={`/remote/${role.slug}`} className="hover:text-brand-700">{role.label}</Link>
          </>
        )}
      </nav>
      <header className="flex gap-4">
        <CompanyLogo name={job.companyName} logo={job.companyLogo} size={56} />
        <div>
          <h1 className="text-2xl font-bold leading-tight text-stone-900 sm:text-3xl">{job.title}</h1>
          <p className="mt-1 text-stone-600">
            <Link href={`/companies/${job.companySlug}`} className="font-medium text-stone-800 hover:text-brand-700">{job.companyName}</Link> · {job.locationLabel} · Posted {postedAgo(job.postedAt).toLowerCase()}
          </p>
        </div>
      </header>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_280px]">
        <div className="min-w-0 rounded-xl border border-stone-200 bg-white p-5 sm:p-7">
          {job.description ? <Description text={job.description} /> : <p className="text-stone-600">The full description is on {job.companyName}&apos;s site.</p>}
        </div>
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <a href={job.applyUrl} rel="nofollow noopener" target="_blank" className="block rounded-lg bg-brand-600 px-4 py-3 text-center font-semibold text-white hover:bg-brand-700">
              Apply on {job.companyName}&apos;s site
            </a>
            <dl className="mt-5 grid gap-4">
              <Fact label="Work from">{where}</Fact>
              <Fact label="Time zone">{zones || "Any US or Canada time zone"}</Fact>
              {pay && <Fact label="Pay">{pay}{job.salaryCurrency === "CAD" ? " (CAD)" : ""}</Fact>}
              <Fact label="Level">{levelLabel(job.level)}</Fact>
              {job.employmentType && <Fact label="Type">{job.employmentType}</Fact>}
              {job.department && <Fact label="Team">{job.department}</Fact>}
            </dl>
            <p className="mt-5 text-xs leading-relaxed text-stone-500">
              From {job.companyName}&apos;s job board ({job.source}). Last checked {postedAgo(job.lastSeenAt).toLowerCase()}; this page closes when the job does.
            </p>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-semibold text-stone-900">Similar remote jobs</h2>
          <JobList jobs={related} />
        </section>
      )}
    </article>
  );
}
