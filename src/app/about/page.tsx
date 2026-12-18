import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/ui";
import { BOT_NAME, SITE_NAME, USER_AGENT } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: `How ${SITE_NAME} finds remote jobs open to people in the US and Canada.`,
  alternates: { canonical: "/about" },
};

const STEPS = [
  ["We read company job boards", "Every few hours we read the job boards companies run themselves, on Greenhouse, Lever, Ashby, Workable and their own sites."],
  ["We keep only remote US & Canada roles", "On-site and hybrid jobs, and remote jobs limited to other countries, are left out. We note the states, provinces and time zones each job asks for."],
  ["You apply on the company's site", "Every Apply button goes straight to the company. When a job comes down from their board, it comes down here too."],
];

export default function AboutPage() {
  return (
    <>
      <PageHeader title={`About ${SITE_NAME}`} intro="Remote jobs you can actually take from the US or Canada, without the reposts, scams and expired listings." />
      <Container className="py-12">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <div key={title} className="rounded-2xl border border-slate-200 bg-white p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 font-bold text-white">{i + 1}</span>
              <h2 className="mt-4 font-bold text-slate-900">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
            </div>
          ))}
        </div>
        <div id="bot" className="mt-10 max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">Our crawler</h2>
          <p className="mt-3 leading-relaxed text-slate-600">
            {BOT_NAME} reads public job boards and career pages. It identifies itself as <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">{USER_AGENT}</code>, follows robots.txt (including Crawl-delay), spaces its requests to each site, and never tries to get past sign-ins, CAPTCHAs or bot protection. To stop it, disallow <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">{BOT_NAME}</code> in your robots.txt.
          </p>
        </div>
      </Container>
    </>
  );
}
