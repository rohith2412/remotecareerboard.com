import Link from "next/link";
import { BrandAurora, HiringLoop, NowHiring, Stat } from "@/components/Fancy";
import { JobList } from "@/components/JobCard";
import ShinyText from "@/components/reactbits/ShinyText";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { FlagCA, FlagUS } from "@/components/icons";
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
  // The busiest companies, those with logos first, for the sliding strip.
  const hiring = [...companies].sort((a, b) => Number(Boolean(b.logo)) - Number(Boolean(a.logo)) || b.jobs - a.jobs).slice(0, 24);
  const n = (v: number) => v.toLocaleString("en-US");

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <BrandAurora />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:linear-gradient(to_bottom,transparent,black_40%,black_70%,transparent)]" />
        <Container className="relative py-20 text-center sm:py-28">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm text-slate-300 backdrop-blur">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-400" />
            </span>
            <ShinyText color="#cbd5e1" shineColor="#ffffff" speed={3}>{`${n(counts.total)} remote jobs · updated every hour`}</ShinyText>
          </p>
          <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold tracking-tight sm:text-6xl">
            Remote jobs you can do from the{" "}
            <span className="bg-gradient-to-r from-brand-300 to-sky-300 bg-clip-text text-transparent">US &amp; Canada</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-300">
            Every role comes straight from the company&apos;s own job board, checked for remote and filtered to where you live. No reposts, no expired listings.
          </p>
          <NowHiring roles={roles.slice(0, 8).map((r) => ({ label: r.label, count: r.count }))} />

          <form action="/jobs" method="get" className="mx-auto mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-black/30 sm:flex-row">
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
          {(
            [
              [counts.total, "open remote jobs"],
              [companies.length, "companies hiring"],
              [counts.countries.CA ?? 0, "open to Canada"],
              [counts.withSalary, "with salary listed"],
            ] as const
          ).map(([v, l]) => (
            <div key={l} className="py-2">
              <div className="text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">
                <Stat value={v} />
              </div>
              <div className="mt-1 text-sm text-slate-500">{l}</div>
            </div>
          ))}
        </Container>
      </section>

      {/* Companies */}
      {hiring.length > 0 && (
        <section className="overflow-hidden bg-white pb-12 pt-4">
          <p className="mb-6 text-center text-sm font-medium uppercase tracking-wider text-slate-400">Hiring remotely right now</p>
          <HiringLoop companies={hiring.map((c) => ({ slug: c.slug, name: c.name, logo: c.logo }))} />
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {roles.map((r) => (
                <SpotlightCard key={r.slug} theme="light" spotlightColor="rgba(30, 144, 255, 0.5)" spotlightSize={220} className="group rounded-2xl! p-5! transition hover:-translate-y-0.5">
                  <Link href={`/remote/${r.slug}`} className="font-semibold text-slate-900 after:absolute after:inset-0 after:z-[2] group-hover:text-brand-700">
                    {r.label}
                  </Link>
                  <div className="mt-1 text-sm text-slate-500">{n(r.count)} open jobs</div>
                </SpotlightCard>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Locations */}
      <section className="py-16">
        <Container>
          <SectionHeading title="Find jobs by location and time zone" sub="Every job says which country, states, provinces and hours it works with." />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              { href: "/remote/usa", title: "Remote jobs in the USA", count: counts.countries.US ?? 0, flag: <FlagUS className="h-6 w-9" /> },
              { href: "/remote/canada", title: "Remote jobs in Canada", count: counts.countries.CA ?? 0, flag: <FlagCA className="h-6 w-9" /> },
            ].map((c) => (
              <SpotlightCard key={c.href} spotlightColor="rgba(96, 180, 251, 0.6)" spotlightSize={320} style={{ "--spotlight-card-surface": "#0f172a" } as React.CSSProperties} className="group flex items-center justify-between rounded-2xl! p-7! text-white">
                <div>
                  <div className="text-3xl">{c.flag}</div>
                  <Link href={c.href} className="mt-3 block text-xl font-bold after:absolute after:inset-0 after:z-[2]">
                    {c.title}
                  </Link>
                  <div className="mt-1 text-slate-300">{n(c.count)} open jobs</div>
                </div>
                <span className="text-2xl text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand-300">→</span>
              </SpotlightCard>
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
