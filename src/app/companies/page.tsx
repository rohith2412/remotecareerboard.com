import type { Metadata } from "next";
import Link from "next/link";
import { CompanyLogo } from "@/components/CompanyLogo";
import { listCompanies } from "@/lib/data";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Companies Hiring Remotely in the US & Canada",
  description: "Companies with remote jobs open to people in the US and Canada right now, and how many roles each has open.",
  alternates: { canonical: "/companies" },
};

export default async function CompaniesPage() {
  const companies = await listCompanies();
  return (
    <>
      <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">Companies hiring remotely</h1>
      <p className="mb-6 mt-2 text-stone-600">{companies.length.toLocaleString("en-US")} companies have remote jobs open to people in the US or Canada right now.</p>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {companies.map((c) => (
          <li key={c.slug}>
            <Link href={`/companies/${c.slug}`} className="flex items-center gap-3 rounded-lg border border-stone-200 bg-white px-3 py-2.5 hover:border-brand-600">
              <CompanyLogo name={c.name} logo={c.logo} size={32} />
              <span className="flex-1 truncate font-medium text-stone-800">{c.name}</span>
              <span className="text-sm text-stone-500">{c.jobs} {c.jobs === 1 ? "job" : "jobs"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
