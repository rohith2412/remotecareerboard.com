import { NextResponse, type NextRequest } from "next/server";
import { runDueChecks } from "@/lib/career-pages/scheduler";
import { recordRun } from "@/lib/career-pages/runs";

export const maxDuration = 300;

// "Run now" on the admin page: one scheduled run, sooner.
export async function POST(req: NextRequest) {
  const startedAt = new Date();
  const r = await runDueChecks({ budgetMs: 120_000, discoverMs: 40_000, publishGraceMs: 60_000 });
  await recordRun({
    source: "admin",
    startedAt,
    checked: r.checked,
    newJobs: r.newJobs,
    closedJobs: r.closedJobs,
    published: r.published,
    companiesAdded: r.discovered?.added ?? 0,
    problems: r.errors.map((e) => `${e.company}: ${e.error}`),
  }).catch(() => {});
  const msg = `Checked ${r.checked} companies, ${r.newJobs} new jobs tracked, ${r.published} published, ${r.closedJobs} closed, ${r.discovered?.added ?? 0} companies added; ${r.stillDue} still due.`;
  return NextResponse.redirect(new URL(`/admin?msg=${encodeURIComponent(msg)}`, req.url), 303);
}
