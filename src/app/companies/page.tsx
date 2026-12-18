import type { Metadata } from "next";
import Link from "next/link";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Container, PageHeader } from "@/components/ui";
import { listCompanies } from "@/lib/data";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Remote Companies in the US & Canada",
  description: "Companies with remote jobs open to people in the US and Canada right now, and how many roles each has open.",
  alternates: { canonical: "/companies" },
};

export default async function CompaniesPage() {
  const companies = await listCompanies();
  return (
    <>
      <PageHeader crumbs={[{ href: "/jobs", label: "Remote jobs" }]} title="Companies hiring remotely" intro={`${companies.length.toLocaleString("en-US")} companies have remote jobs open to people in the US or Canada right now.`} />
      <Container className="py-6 sm:py-10">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {companies.map((c) => (
            <li key={c.slug} className="min-w-0">
              <Link href={`/companies/${c.slug}`} className="group flex h-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition sm:gap-4 sm:p-5 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md">
                <CompanyLogo name={c.name} logo={c.logo} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-slate-900 group-hover:text-brand-700">{c.name}</div>
                  <div className="mt-0.5 text-sm text-slate-500">
                    {c.jobs} remote {c.jobs === 1 ? "job" : "jobs"}
                  </div>
                </div>
                <span className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
