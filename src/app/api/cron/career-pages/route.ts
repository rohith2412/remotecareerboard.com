import { NextResponse, type NextRequest } from "next/server";
import { connection } from "next/server";
import { runDueChecks } from "@/lib/career-pages/scheduler";

// Vercel stops a function after this many seconds; the run plans its time to end well before (scheduler.ts).
export const maxDuration = 300;

// Called every 15 minutes by Vercel Cron (vercel.json; needs the Pro plan, Hobby allows once a day): checks the companies that are due, finds new companies, publishes new remote jobs
// and closes the ones that are gone.
export async function GET(req: NextRequest) {
  await connection();
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || req.headers.get("authorization")?.trim() !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await runDueChecks());
}
