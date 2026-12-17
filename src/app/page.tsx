import Link from "next/link";
import { CompanyLogo } from "@/components/CompanyLogo";
import { JobList } from "@/components/JobCard";
import { Container, SearchIcon, SectionHeading } from "@/components/ui";
import { facetCounts, listCompanies, searchJobs } from "@/lib/data";
import { TZ_PAGES } from "@/lib/landings";
import { ROLES } from "@/lib/roles";
import { MIN_INDEXABLE_JOBS } from "@/lib/site";

export const revalidate = 600;

const POPULAR = ["software-engineer", "product-manager", "designer", "data-scientist", "customer-success", "sales"];

export default async function Home() {
  const [{ jobs }, counts, companies] = await Promise.all([searchJobs({}, 1, 12), facetCounts(), listCompanies(500)]);
  const roles = ROLES.map((r) => ({ ...r, count: counts.roles[r.slug] ?? 0 }))
    .filter((r) => r.count >= MIN_INDEXABLE_JOBS)
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
  const withLogos = companies.filter((c) => c.logo).slice(0, 12);
  const n = (v: number) => v.toLocaleString("en-US");

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-brand-500/25 blur-3xl" />
          <div className="absolute -bottom-48 right-0 h-[30rem] w-[30rem] rounded-full bg-sky-500/20 blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px]" />
        </div>
        <Container className="relative py-20 text-center sm:py-28">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm text-slate-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-400" />
            </span>
            {n(counts.total)} remote jobs · updated every hour
          </p>
          <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold tracking-tight sm:text-6xl">
            Remote jobs you can do from the{" "}
            <span className="bg-gradient-to-r from-brand-300 to-sky-300 bg-clip-text text-transparent">US &amp; Canada</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-300">
            Every role comes straight from the company&apos;s own job board, checked for remote and filtered to where you live. No reposts, no expired listings.
          </p>

          <form action="/jobs" method="get" className="mx-auto mt-10 flex max-w-3xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-black/30 sm:flex-row">
            <label className="flex flex-1 items-center gap-3 px-3">
              <SearchIcon className="h-5 w-5 shrink-0 text-slate-400" />
              <span className="sr-only">Job title or company</span>
              <input name="q" placeholder="Job title, skill or company" className="w-full py-3 text-slate-900 placeholder:text-slate-400 focus:outline-none" />
            </label>
            <label className="flex items-center border-t border-slate-100 px-3 sm:border-l sm:border-t-0">
              <span className="sr-only">Country</span>
              <select name="country" defaultValue="" className="w-full bg-transparent py-3 text-slate-700 focus:outline-none sm:w-44">
                <option value="">US or Canada</option>
                <option value="US">Open to the US</option>
                <option value="CA">Open to Canada</option>
              </select>
            </label>
            <button className="rounded-xl bg-brand-600 px-7 py-3 font-semibold text-white transition hover:bg-brand-700">Search jobs</button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className="text-slate-400">Popular:</span>
            {POPULAR.map((slug) => {
              const r = ROLES.find((x) => x.slug === slug)!;
              return (
                <Link key={slug} href={`/remote/${slug}`} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-slate-200 transition hover:border-brand-400 hover:text-white">
                  {r.label}
                </Link>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Numbers */}
      <section className="border-b border-slate-200 bg-white">
        <Container className="grid grid-cols-2 divide-slate-200 py-8 text-center sm:grid-cols-4 sm:divide-x">
          {[
            [n(counts.total), "open remote jobs"],
            [n(companies.length), "companies hiring"],
            [n(counts.countries.CA ?? 0), "open to Canada"],
            [n(counts.withSalary), "with salary listed"],
          ].map(([v, l]) => (
            <div key={l} className="py-2">
              <div className="text-2xl font-bold text-slate-900 sm:text-3xl">{v}</div>
              <div className="mt-1 text-sm text-slate-500">{l}</div>
            </div>
          ))}
        </Container>
      </section>

      {/* Companies */}
      {withLogos.length > 0 && (
        <section className="bg-white pb-12 pt-4">
          <Container>
            <p className="mb-6 text-center text-sm font-medium uppercase tracking-wider text-slate-400">Hiring remotely right now</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {withLogos.map((c) => (
                <Link key={c.slug} href={`/companies/${c.slug}`} className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-sm">
                  <CompanyLogo name={c.name} logo={c.logo} size={24} />
                  {c.name}
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Latest */}
      <section className="py-16">
        <Container>
          <SectionHeading title="Latest remote jobs" sub="Fresh from company job boards in the last few hours." href="/jobs" linkLabel="View all jobs" />
          {jobs.length ? (
            <JobList jobs={jobs} />
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">The first jobs are on their way.</p>
          )}
          <div className="mt-8 text-center">
            <Link href="/jobs" className="inline-flex rounded-xl bg-slate-900 px-6 py-3 font-semibold text-white transition hover:bg-slate-700">
              Browse all {n(counts.total)} jobs
            </Link>
          </div>
        </Container>
      </section>

      {/* Categories */}
      {roles.length > 0 && (
        <section className="border-y border-slate-200 bg-white py-16">
          <Container>
            <SectionHeading title="Browse by category" sub="Remote roles across every kind of work." />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {roles.map((r) => (
                <Link key={r.slug} href={`/remote/${r.slug}`} className="group rounded-2xl border border-slate-200 bg-slate-50/50 p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-white hover:shadow-md">
                  <div className="font-semibold text-slate-900 group-hover:text-brand-700">{r.label}</div>
                  <div className="mt-1 text-sm text-slate-500">{n(r.count)} open jobs</div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Locations */}
      <section className="py-16">
        <Container>
          <SectionHeading title="Find jobs by location and time zone" sub="Every job says which country, states, provinces and hours it works with." />
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { href: "/remote/usa", title: "Remote jobs in the USA", count: counts.countries.US ?? 0, flag: "🇺🇸" },
              { href: "/remote/canada", title: "Remote jobs in Canada", count: counts.countries.CA ?? 0, flag: "🇨🇦" },
            ].map((c) => (
              <Link key={c.href} href={c.href} className="group flex items-center justify-between rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-7 text-white transition hover:shadow-xl">
                <div>
                  <div className="text-3xl">{c.flag}</div>
                  <div className="mt-3 text-xl font-bold">{c.title}</div>
                  <div className="mt-1 text-slate-300">{n(c.count)} open jobs</div>
                </div>
                <span className="text-2xl text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand-300">→</span>
              </Link>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {Object.entries(TZ_PAGES)
              .filter(([, t]) => t.tz !== "AT")
              .map(([slug, t]) => (
                <Link key={slug} href={`/remote/${slug}`} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-md">
                  <div className="font-semibold text-slate-900">{t.name}</div>
                  <div className="mt-1 text-sm text-slate-500">{n(counts.zones[t.tz] ?? 0)} jobs ask for {t.tz} hours</div>
                </Link>
              ))}
          </div>
        </Container>
      </section>
    </>
  );
}
