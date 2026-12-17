import Link from "next/link";
import { Filters } from "@/components/Filters";
import { JobList } from "@/components/JobCard";
import { Related } from "@/components/Related";
import { facetCounts, listCompanies, searchJobs } from "@/lib/data";
import { SITE_NAME } from "@/lib/site";
import { CompanyLogo } from "@/components/CompanyLogo";

export const revalidate = 600;

export default async function Home() {
  const [{ jobs }, counts, companies] = await Promise.all([searchJobs({}, 1, 20), facetCounts(), listCompanies(12)]);
  return (
    <>
      <section className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">Remote jobs open to people in the US and Canada</h1>
        <p className="mt-3 max-w-2xl text-stone-600">
          {SITE_NAME} reads companies&apos; own job boards every hour and keeps only remote roles you can do from the US or Canada, with the time zones, states and provinces each one allows.
          {counts.total > 0 && (
            <>
              {" "}
              <strong className="text-stone-900">{counts.total.toLocaleString("en-US")}</strong> open now, {counts.withSalary.toLocaleString("en-US")} with pay listed.
            </>
          )}
        </p>
        <div className="mt-5">
          <Filters value={{}} />
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xl font-semibold text-stone-900">Latest remote jobs</h2>
          <Link href="/jobs" className="text-sm text-brand-700 hover:underline">
            See all →
          </Link>
        </div>
        {jobs.length ? <JobList jobs={jobs} /> : <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-stone-600">The first jobs are on their way: the scraper adds new remote roles every hour.</p>}
      </section>

      {companies.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-semibold text-stone-900">Companies hiring remotely</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {companies.map((c) => (
              <li key={c.slug}>
                <Link href={`/companies/${c.slug}`} className="flex items-center gap-3 rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm hover:border-brand-600">
                  <CompanyLogo name={c.name} logo={c.logo} size={28} />
                  <span className="flex-1 truncate">{c.name}</span>
                  <span className="text-stone-500">{c.jobs}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Related />
    </>
  );
}
