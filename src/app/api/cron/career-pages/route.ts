import { NextResponse, type NextRequest } from "next/server";
import { connection } from "next/server";
import { runDueChecks } from "@/lib/career-pages/scheduler";

// Vercel stops a function after this many seconds; the run plans its time to end well before (scheduler.ts).
export const maxDuration = 800;

// Not scheduled any more (vercel.json has no cron; scripts/local-cron.ts runs the checks on a computer). Was called once a day by Vercel Cron as one batch in four parts, at 10:00, 10:15, 10:30 and 10:45 UTC (early morning in
// North America; vercel.json): a single run can't check every company before Vercel stops it. Each part checks the
// companies that are due, publishes new remote jobs and closes the ones that are gone; the first also looks for new
// companies. One daily batch instead of runs all day: Vercel bills each run's whole duration, and every run carried
// fixed work (company search, start-up) whatever it found.
export async function GET(req: NextRequest) {
  await connection();
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || req.headers.get("authorization")?.trim() !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const discoverMs = new Date().getUTCMinutes() < 10 ? 60_000 : 0;
  return NextResponse.json(await runDueChecks({ budgetMs: 600_000, discoverMs, publishGraceMs: 60_000, concurrency: 8 }));
}
