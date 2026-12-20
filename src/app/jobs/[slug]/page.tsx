import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { jobRow } from "@/components/JobCard";
import { JobView } from "@/components/JobView";
import { getJob, relatedJobs } from "@/lib/data";
import { jobPostingJsonLd, jobSeoDescription, jobSeoTitle, jobShareTitle, levelLabel, postedAgo, regionNames, salaryLabel, timeZoneLabel } from "@/lib/job-seo";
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

export default async function JobPage({ params }: Props) {
  const job = await getJob((await params).slug);
  // A closed job's page is gone (404), and it has left the sitemap.
  if (!job || job.closed) notFound();
  const related = await relatedJobs(job);
  const pay = salaryLabel(job);
  const zones = timeZoneLabel(job.timeZones);
  const where = job.regions.length ? regionNames(job.regions).join(", ") : job.countries.map((c) => (c === "CA" ? "Anywhere in Canada" : "Anywhere in the US")).join(" or ");
  const role = job.roles.map((r) => ROLE_BY_SLUG.get(r)).find(Boolean);
  // The page is laid out by a client component handed only the job's own text. It's rendered here into the same HTML
  // as before; what shrinks is the copy of the page Next stores beside the HTML (three times per page), which
  // otherwise repeats every class name and icon. Vercel bills each stored page by size.
  const jsonLd = jobPostingJsonLd(job);
  return (
    <JobView
      slug={job.slug}
      title={job.title}
      company={job.companyName}
      companySlug={job.companySlug}
      companyDomain={job.companyDomain}
      logo={job.companyLogo}
      role={role ? { slug: role.slug, label: role.label } : null}
      location={job.locationLabel}
      pay={pay}
      cad={job.salaryCurrency === "CAD"}
      zones={zones}
      level={levelLabel(job.level)}
      where={where}
      employmentType={job.employmentType}
      department={job.department}
      source={job.source}
      applyUrl={job.applyUrl}
      posted={postedAgo(job.postedAt).toLowerCase()}
      checked={postedAgo(job.lastSeenAt).toLowerCase()}
      description={job.description}
      related={related.map(jobRow)}
      // The description is sent once: JobView fills it in from the text unless the job has none.
      jsonLd={{ ...jsonLd, description: job.description ? "" : String(jsonLd.description) }}
      breadcrumb={breadcrumbJsonLd([["Remote jobs", "/jobs"], ...(role ? [[role.label, `/remote/${role.slug}`] as [string, string]] : []), [job.title, `/jobs/${job.slug}`]])}
    />
  );
}
