import type { Metadata } from "next";
import { Filters } from "@/components/Filters";
import { JobList } from "@/components/JobCard";
import { Pagination } from "@/components/Pagination";
import { PAGE_SIZE, searchJobs } from "@/lib/data";
import { parseFilters } from "@/lib/filters";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { params } = parseFilters(await searchParams);
  const filtered = Object.keys(params).length > 0;
  return {
    title: "All Remote Jobs in the US & Canada",
    description: "Search every remote job open to people in the US and Canada by keyword, country, time zone, role, level, salary and date posted.",
    alternates: { canonical: "/jobs" },
    // Filtered searches are endless combinations: followed, not indexed. The list pages cover the useful ones.
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function JobsPage({ searchParams }: Props) {
  const { filters, page, params } = parseFilters(await searchParams);
  const { jobs, total } = await searchJobs(filters, page);
  return (
    <>
      <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">Remote jobs in the US &amp; Canada</h1>
      <p className="mb-5 mt-2 text-stone-600">
        {total.toLocaleString("en-US")} open {total === 1 ? "job matches" : "jobs match"}
        {Object.keys(params).length ? " your filters" : ""}.
      </p>
      <Filters value={filters} />
      <div className="mt-6">
        {jobs.length ? <JobList jobs={jobs} /> : <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-stone-600">No open jobs match these filters right now. Try fewer filters.</p>}
        <Pagination page={page} total={total} pageSize={PAGE_SIZE} path="/jobs" params={params} />
      </div>
    </>
  );
}
