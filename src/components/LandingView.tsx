import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JobList } from "./JobCard";
import { Related } from "./Related";
import { LinkGrid } from "./LinkGrid";
import { facetCounts, searchJobs } from "@/lib/data";
import { COUNTRY_PAGES, TZ_NAMES, type Landing } from "@/lib/landings";
import { TIME_ZONES } from "@/lib/remote";
import { ROLE_BY_SLUG } from "@/lib/roles";
import { MIN_INDEXABLE_JOBS } from "@/lib/site";

export async function landingMetadata(landing: Landing | null): Promise<Metadata> {
  if (!landing) return { title: "Not found", robots: { index: false } };
  const { total } = await searchJobs(landing.filter, 1, 1);
  return {
    title: total ? `${landing.title}: ${total.toLocaleString("en-US")} Open` : landing.title,
    description: landing.description,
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

  return (
    <>
      <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{landing.h1}</h1>
      <p className="mt-2 max-w-3xl text-stone-600">{landing.intro}</p>
      <ul className="mt-4 flex flex-wrap gap-2 text-sm">
        <li className="rounded-full bg-brand-50 px-3 py-1 font-medium text-brand-700">{total.toLocaleString("en-US")} open jobs</li>
        {counts.withSalary > 0 && <li className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">{counts.withSalary} with pay listed</li>}
        {counts.countries.US ? <li className="rounded-full bg-stone-100 px-3 py-1 text-stone-700">{counts.countries.US} open to the US</li> : null}
        {counts.countries.CA ? <li className="rounded-full bg-stone-100 px-3 py-1 text-stone-700">{counts.countries.CA} open to Canada</li> : null}
        {landing.kind !== "tz" && zones.length > 0 && <li className="rounded-full bg-sky-50 px-3 py-1 text-sky-800">Named time zones: {zones.join(", ")}</li>}
      </ul>
      <div className="mt-6">
        <JobList jobs={jobs} />
      </div>
      <p className="mt-6 text-sm text-stone-500">
        {total > jobs.length ? `Showing the newest ${jobs.length} of ${total.toLocaleString("en-US")}. ` : ""}Want more filters? <Link href={`/jobs?${new URLSearchParams(Object.entries(landing.filter).filter(([k, v]) => v !== undefined && k !== "tzStrict").map(([k, v]) => [k, String(v)])).toString()}`} className="text-brand-700 hover:underline">Search these jobs by level, salary and date</Link>.
      </p>
      {landing.kind === "role" && <LinkGrid title="By country" links={roleCountry.filter((l) => l.count > 0)} />}
      <Related exclude={landing.path} />
    </>
  );
}
