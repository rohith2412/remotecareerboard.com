import { NextResponse, type NextRequest } from "next/server";
import { connection } from "next/server";
import { runDueChecks } from "@/lib/career-pages/scheduler";

// Vercel stops a function after this many seconds; the run plans its time to end well before (scheduler.ts).
export const maxDuration = 420;

// When the day's search for new companies runs (UTC hour; the 10:00 run, early morning in North America).
const DISCOVERY_HOUR = 10;

// Called every 2 hours by Vercel Cron (vercel.json; needs the Pro plan, Hobby allows once a day): checks the
// companies that are due, publishes new remote jobs and closes the ones that are gone; once a day it also looks for
// new companies. Few long runs instead of many short ones: Vercel bills each run's whole duration, and every run
// carried fixed work (company search, start-up) whatever it found.
export async function GET(req: NextRequest) {
  await connection();
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || req.headers.get("authorization")?.trim() !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const discoverMs = new Date().getUTCHours() === DISCOVERY_HOUR ? 60_000 : 0;
  return NextResponse.json(await runDueChecks({ budgetMs: 240_000, discoverMs, publishGraceMs: 45_000 }));
}
