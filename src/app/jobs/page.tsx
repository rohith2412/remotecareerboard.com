import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { FilterPanel } from "@/components/FilterPanel";
import { JobGrid } from "@/components/JobCard";
import { Pagination } from "@/components/Pagination";
import { PAGE_SIZE, searchJobs } from "@/lib/data";
import { parseFilters } from "@/lib/filters";
import { jsonLdString } from "@/lib/job-seo";
import { SITE_NAME, SITE_URL, fitTitle } from "@/lib/site";

// Who the site is and how to search it, for search engines (the site name and logo in results, and a search box).
const SITE_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: "remotecareerboard.com",
    url: `${SITE_URL}/`,
    potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/jobs?q={search_term_string}` }, "query-input": "required name=search_term_string" },
  },
  { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/icon.svg` },
];

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { params, page } = parseFilters(await searchParams);
  const filtered = Object.keys(params).some((k) => k !== "page");
  // Each page of the full list is its own page to Google (its own address, title and canonical), so the jobs
  // deeper in the list are reached by links as well as by the sitemap.
  const nth = !filtered && page > 1 ? page : 0;
  return {
    title: nth ? fitTitle(`All Remote Jobs in the US & Canada – Page ${nth}`, `Remote Jobs in the US & Canada – Page ${nth}`) : "All Remote Jobs in the US & Canada",
    description: nth
      ? `Page ${nth} of every remote job open to people in the US and Canada, newest first.`
      : "Search every remote job open to people in the US and Canada by keyword, country, time zone, role, level, salary and date posted.",
    alternates: { canonical: nth ? `/jobs?page=${nth}` : "/jobs" },
    // Filtered searches are endless combinations: followed, not indexed. The list pages cover the useful ones.
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function JobsPage({ searchParams }: Props) {
  const { filters, page, params } = parseFilters(await searchParams);
  const { jobs, total } = await searchJobs(filters, page);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // Past the last page: a real 404, not an empty page that search engines flag as a "soft 404".
  if (page > pages) notFound();
  const active = Object.keys(params).filter((k) => k !== "page").length;
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-6 lg:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(SITE_JSON_LD) }} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr] lg:gap-8">
        <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:rounded-2xl">
          <details className="group lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-3.5 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
              <span>
                Filters
                {active > 0 && <span className="ml-2 rounded-full bg-slate-900 px-2 py-0.5 text-xs text-white">{active}</span>}
              </span>
              <span className="text-slate-400 transition group-open:rotate-180">⌄</span>
            </summary>
            <div className="mt-3">
              <FilterPanel filters={filters} params={params} total={total} />
            </div>
          </details>
          <div className="hidden lg:block">
            <FilterPanel filters={filters} params={params} total={total} />
          </div>
        </aside>

        <section className="job-results min-w-0">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Remote jobs in the US &amp; Canada</h1>
              <p className="mt-1 text-sm text-slate-500">
                <span className="font-semibold tabular-nums text-slate-900">{total.toLocaleString("en-US")}</span> {active ? (total === 1 ? "job matches" : "jobs match") : "jobs open now"}
                <span className="mx-1.5 text-slate-300">·</span>
                page {page} of {pages.toLocaleString("en-US")}
              </p>
            </div>
          </div>
          {jobs.length ? (
            <JobGrid jobs={jobs} />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="font-semibold text-slate-900">No jobs match these filters right now</p>
              <p className="mt-1 text-sm text-slate-500">Try removing a filter or searching a broader title.</p>
              <Link href="/jobs" className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white">
                Clear filters
              </Link>
            </div>
          )}
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} path="/jobs" params={params} />
        </section>
      </div>
    </div>
  );
}
