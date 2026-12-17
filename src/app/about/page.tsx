import type { Metadata } from "next";
import { BOT_NAME, SITE_NAME, USER_AGENT } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: `How ${SITE_NAME} finds remote jobs open to people in the US and Canada.`,
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="max-w-2xl space-y-4 text-stone-700">
      <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">About {SITE_NAME}</h1>
      <p>
        {SITE_NAME} lists remote jobs that people living in the United States or Canada can apply for. Every job comes from the hiring company&apos;s own job board, read every few hours, and you apply on the company&apos;s own site.
      </p>
      <p>
        We keep a job only when it is remote and open to the US or Canada. On-site and hybrid roles, and remote roles limited to other countries, are left out. When a company names the time zones, states or provinces a job is open to, the listing says so. When the job leaves the company&apos;s board, its page here closes.
      </p>
      <h2 id="bot" className="pt-4 text-xl font-semibold text-stone-900">Our crawler</h2>
      <p>
        {BOT_NAME} reads public job boards and career pages. It identifies itself as <code className="rounded bg-stone-100 px-1 text-sm">{USER_AGENT}</code>, follows robots.txt (including Crawl-delay), spaces its requests to each site, and never tries to get past sign-ins, CAPTCHAs or bot protection. To stop it, disallow <code className="rounded bg-stone-100 px-1 text-sm">{BOT_NAME}</code> in your robots.txt.
      </p>
    </div>
  );
}
