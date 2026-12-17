import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompanyLogo } from "@/components/CompanyLogo";
import { JobList } from "@/components/JobCard";
import { getCompany } from "@/lib/data";
import { TZ_NAMES } from "@/lib/landings";
import type { TimeZone } from "@/lib/remote";
import { MIN_INDEXABLE_JOBS } from "@/lib/site";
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
    title: `${c.name} Remote Jobs: ${c.jobs} Open ${c.jobs === 1 ? "Role" : "Roles"} (US & Canada)`,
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
      <header className="flex items-center gap-4">
        <CompanyLogo name={c.name} logo={c.logo} size={64} />
        <div>
          <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{c.name} Remote Jobs</h1>
          <p className="mt-1 text-stone-600">
            {c.jobs} open remote {c.jobs === 1 ? "role" : "roles"}: {us} open to the US, {ca} open to Canada
            {zones.length ? `; some ask for ${zones.map((z) => TZ_NAMES[z]).join(", ")} hours` : ""}.
            {c.domain && (
              <>
                {" "}
                <a href={`https://${c.domain}`} rel="nofollow noopener" target="_blank" className="text-brand-700 hover:underline">{c.domain}</a>
              </>
            )}
          </p>
        </div>
      </header>
      <div className="mt-6">
        <JobList jobs={c.jobList} />
      </div>
    </>
  );
}
