import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompanyLogo } from "@/components/CompanyLogo";
import Link from "next/link";
import { JobList } from "@/components/JobCard";
import { Container } from "@/components/ui";
import { getCompany } from "@/lib/data";
import { TZ_NAMES } from "@/lib/landings";
import type { TimeZone } from "@/lib/remote";
import { jsonLdString } from "@/lib/job-seo";
import { breadcrumbJsonLd, fitTitle, MIN_INDEXABLE_JOBS } from "@/lib/site";
import { clipWords } from "@/lib/text";

export const revalidate = 3600;

export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCompany((await params).slug);
  if (!c) return { title: "Not found", robots: { index: false } };
  const examples = c.jobList.slice(0, 2).map((j) => j.title).join(", ");
  return {
    title: fitTitle(`${c.name} Remote Jobs: ${c.jobs} Open ${c.jobs === 1 ? "Role" : "Roles"}`, `${c.name} Remote Jobs (${c.jobs} Open)`, `${c.name} Remote Jobs`),
    description: clipWords(`${c.name} has ${c.jobs} remote ${c.jobs === 1 ? "job" : "jobs"} open to people in the US and Canada, including ${examples}. See pay, time zones and where you can work from.`, 158),
    alternates: { canonical: `/companies/${c.slug}` },
    ...(c.jobs < MIN_INDEXABLE_JOBS ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function CompanyPage({ params }: Props) {
  const c = await getCompany((await params).slug);
  if (!c) notFound();
  const us = c.jobList.filter((j) => j.countries.includes("US")).length;
  const ca = c.jobList.filter((j) => j.countries.includes("CA")).length;
  const zones = [...new Set(c.jobList.flatMap((j) => j.timeZones).filter((z) => z !== "any"))] as TimeZone[];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbJsonLd([["Companies", "/companies"], [c.name, `/companies/${c.slug}`]])) }} />
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-80 w-80 rounded-full bg-brand-100/60 blur-3xl" />
        <Container className="relative py-7 sm:py-14">
          <nav className="mb-4 flex gap-1.5 sm:mb-5 text-sm text-slate-500" aria-label="Breadcrumb">
            <Link href="/companies" className="hover:text-brand-700">Companies</Link>
            <span className="text-slate-300">/</span>
            <span>{c.name}</span>
          </nav>
          <div className="flex items-start gap-4 sm:items-center sm:gap-5">
            <div className="hidden shrink-0 sm:block">
              <CompanyLogo name={c.name} logo={c.logo} size={80} />
            </div>
            <div className="shrink-0 sm:hidden">
              <CompanyLogo name={c.name} logo={c.logo} size={52} />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">{c.name} Remote Jobs</h1>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[13px] sm:gap-2 sm:text-sm">
                <span className="rounded-full bg-brand-600 px-3 py-1 font-medium text-white">{c.jobs} open {c.jobs === 1 ? "role" : "roles"}</span>
                {us > 0 && <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{us} open to the US</span>}
                {ca > 0 && <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{ca} open to Canada</span>}
                {zones.length > 0 && <span className="rounded-full bg-sky-50 px-3 py-1 text-sky-800">Some ask for {zones.map((z) => TZ_NAMES[z]).join(", ")} hours</span>}
                {c.domain && (
                  <a href={`https://${c.domain}`} rel="nofollow noopener" target="_blank" className="rounded-full border border-slate-200 px-3 py-1 text-slate-600 hover:border-brand-300 hover:text-brand-700">
                    {c.domain} ↗
                  </a>
                )}
              </div>
            </div>
          </div>
        </Container>
      </section>
      <Container className="py-6 sm:py-10">
        <JobList jobs={c.jobList} />
      </Container>
    </>
  );
}
