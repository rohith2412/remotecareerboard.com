import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { JobList } from "@/components/JobCard";
import { Container, PageHeader } from "@/components/ui";
import { readSession, SESSION_COOKIE } from "@/lib/admin-auth";
import { savedJobs } from "@/lib/data";

export const metadata: Metadata = { title: "Saved jobs", robots: { index: false, follow: false } };

export default async function SavedPage() {
  const s = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s?.uid) redirect("/login?next=/saved");
  const { open, closed } = await savedJobs(s.uid);
  return (
    <>
      <PageHeader title="Saved jobs" intro={open.length ? `${open.length} saved ${open.length === 1 ? "job is" : "jobs are"} still open.` : "Jobs you save show up here."} />
      <Container className="py-10">
        {open.length ? (
          <JobList jobs={open} savedSlugs={new Set(open.map((j) => j.slug))} />
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="font-semibold text-slate-900">No saved jobs yet</p>
            <p className="mt-1 text-sm text-slate-500">Tap “Save job” on any job to keep it here.</p>
            <Link href="/jobs" className="mt-5 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">Find jobs</Link>
          </div>
        )}
        {closed > 0 && <p className="mt-6 text-sm text-slate-500">{closed} saved {closed === 1 ? "job has" : "jobs have"} since closed.</p>}
      </Container>
    </>
  );
}
