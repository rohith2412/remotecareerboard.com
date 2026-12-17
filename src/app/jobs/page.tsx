import type { Metadata } from "next";
import Link from "next/link";
import { FilterSidebar, Filters } from "@/components/Filters";
import { JobList } from "@/components/JobCard";
import { Pagination } from "@/components/Pagination";
import { Container } from "@/components/ui";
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
  const filtered = Object.keys(params).length > 0;
  return (
    <>
      <section className="border-b border-slate-200 bg-white">
        <Container className="py-10">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Find remote jobs</h1>
          <p className="mt-2 text-slate-600">Remote roles open to people in the US and Canada, straight from company career pages.</p>
          <div className="mt-6">
            <Filters value={filters} />
          </div>
        </Container>
      </section>
      <Container className="grid gap-8 py-10 lg:grid-cols-[280px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <details className="group lg:hidden">
            <summary className="mb-4 flex cursor-pointer list-none items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
              Filters <span className="text-slate-400 group-open:rotate-180">⌄</span>
            </summary>
            <FilterSidebar value={filters} />
          </details>
          <div className="hidden lg:block">
            <FilterSidebar value={filters} />
          </div>
        </aside>
        <div className="min-w-0">
          <p className="mb-4 text-sm text-slate-600">
            <strong className="text-slate-900">{total.toLocaleString("en-US")}</strong> {total === 1 ? "job" : "jobs"}
            {filtered ? " match your search" : " open now"}
          </p>
          {jobs.length ? (
            <JobList jobs={jobs} />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="font-semibold text-slate-900">No jobs match these filters right now</p>
              <p className="mt-1 text-sm text-slate-500">Try removing a filter or searching a broader title.</p>
              <Link href="/jobs" className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white">Clear filters</Link>
            </div>
          )}
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} path="/jobs" params={params} />
        </div>
      </Container>
    </>
  );
}
