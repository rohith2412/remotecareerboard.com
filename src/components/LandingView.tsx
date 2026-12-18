import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JobList } from "./JobCard";
import { Related } from "./Related";
import { LinkGrid } from "./LinkGrid";
import { Container, PageHeader } from "./ui";
import { facetCounts, searchJobs } from "@/lib/data";
import { COUNTRY_PAGES, TZ_NAMES, type Landing } from "@/lib/landings";
import { TIME_ZONES } from "@/lib/remote";
import { ROLE_BY_SLUG } from "@/lib/roles";
import { jsonLdString } from "@/lib/job-seo";
import { clipWords } from "@/lib/text";
import { breadcrumbJsonLd, fitTitle, MIN_INDEXABLE_JOBS } from "@/lib/site";

export async function landingMetadata(landing: Landing | null): Promise<Metadata> {
  if (!landing) return { title: "Not found", robots: { index: false } };
  const { total } = await searchJobs(landing.filter, 1, 1);
  return {
    title: total ? fitTitle(`${landing.title}: ${total.toLocaleString("en-US")} Open`, landing.title) : fitTitle(landing.title),
    description: clipWords(landing.description, 158),
    alternates: { canonical: landing.path },
    // Too few jobs to be worth a search result: kept out of the index (and the sitemap) until it has more.
    ...(total < MIN_INDEXABLE_JOBS ? { robots: { index: false, follow: true } } : {}),
  };
}

// The newest jobs on the page (it is cached and refreshed hourly); the full list is one click away in search.
const LANDING_JOBS = 100;

export async function LandingView({ landing }: { landing: Landing | null }) {
  if (!landing) notFound();
  const [{ jobs, total }, counts] = await Promise.all([searchJobs(landing.filter, 1, LANDING_JOBS), facetCounts(landing.filter)]);
  // Never an empty page: with no open jobs it doesn't exist.
  if (!total || !jobs.length) notFound();
  const zones = TIME_ZONES.filter((z) => (counts.zones[z] ?? 0) > 0).map((z) => `${TZ_NAMES[z]} (${counts.zones[z]})`);
  const role = landing.filter.role ? ROLE_BY_SLUG.get(landing.filter.role) : undefined;

  // Role pages link to their country versions, country pages to the roles within them.
  const roleCountry = role
    ? Object.entries(COUNTRY_PAGES).map(([slug, c]) => ({ href: `/remote/${role.slug}/${slug}`, label: `Remote ${role.label} jobs in ${c.country === "CA" ? "Canada" : "the USA"}`, count: counts.countries[c.country] ?? 0 }))
    : [];

  const query = new URLSearchParams(Object.entries(landing.filter).filter(([k, v]) => v !== undefined && k !== "tzStrict").map(([k, v]) => [k, String(v)])).toString();
  const chip = "rounded-full px-2.5 py-1 text-[13px] font-medium sm:px-3 sm:text-sm";
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbJsonLd([["Remote jobs", "/jobs"], [landing.h1, landing.path]])) }} />
      <PageHeader crumbs={[{ href: "/jobs", label: "Remote jobs" }]} title={landing.h1} intro={landing.intro}>
        <ul className="mt-4 flex flex-wrap gap-1.5 sm:mt-6 sm:gap-2">
          <li className={`${chip} bg-brand-600 text-white`}>{total.toLocaleString("en-US")} open jobs</li>
          {counts.withSalary > 0 && <li className={`${chip} bg-brand-50 text-brand-800`}>{counts.withSalary} with salary</li>}
          {counts.countries.US ? <li className={`${chip} bg-slate-100 text-slate-700`}>{counts.countries.US} open to the US</li> : null}
          {counts.countries.CA ? <li className={`${chip} bg-slate-100 text-slate-700`}>{counts.countries.CA} open to Canada</li> : null}
          {landing.kind !== "tz" && zones.length > 0 && <li className={`${chip} bg-sky-50 text-sky-800`}>Time zones named: {zones.join(", ")}</li>}
        </ul>
      </PageHeader>
      <Container className="py-6 sm:py-10">
        <JobList jobs={jobs} />
        <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="text-slate-600">
            {total > jobs.length ? `Showing the newest ${jobs.length} of ${total.toLocaleString("en-US")}. ` : ""}Narrow these down by level, salary and date posted.
          </p>
          <Link href={`/jobs?${query}`} className="shrink-0 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700">
            Filter these jobs
          </Link>
        </div>
        {landing.kind === "role" && <LinkGrid title="By country" links={roleCountry.filter((l) => l.count > 0)} />}
        <Related exclude={landing.path} />
      </Container>
    </>
  );
}
