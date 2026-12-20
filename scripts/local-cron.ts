// Runs the job checks on this computer instead of Vercel (Vercel bills every minute a cron run takes): checks the
// companies that are due, publishes new jobs, closes gone ones, tells search engines, then asks the live site to
// refresh the job pages that changed. macOS runs it every hour while the Mac is awake (set up by
// scripts/install-local-cron.mjs; log in .local-cron/run.log). By hand:
//   npx tsx --env-file=.env.local scripts/local-cron.ts
// Needs in .env.local: MONGODB_URI (the live database), ADMIN_PASSWORD (as on Vercel: it signs the refresh request),
// and GOOGLE_INDEXING_KEY for Google's Indexing API (optional).
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";
import { firewallKey, KEY_HEADER } from "../src/lib/firewall/key";

const SITE = "https://remotecareerboard.com";
const LOCK = join(tmpdir(), "remotecareerboard-local-cron.lock");
const DISCOVERED_AT = join(homedir(), ".remotecareerboard-discovered-at");
// Page refreshes the live site didn't take (no internet, the site down), sent again with the next run, so a closed
// job's page never stays up.
const UNSENT = join(homedir(), ".remotecareerboard-unsent-refreshes.json");
const DAY = 86_400_000;

// Search engine pings and links are for the live site.
process.env.VERCEL_ENV = "production";
process.env.NEXT_PUBLIC_SITE_URL = SITE;
// Up to 50 Google notices a round; Google's 200 a day stops the rest (a refusal ends that round's notices).
process.env.GOOGLE_INDEXING_PER_RUN ??= "50";

const stamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);

function lock(): boolean {
  if (existsSync(LOCK)) {
    const pid = Number(readFileSync(LOCK, "utf8"));
    try {
      process.kill(pid, 0);
      return false; // the last run is still going
    } catch {
      // left by a run that died
    }
  }
  writeFileSync(LOCK, String(process.pid));
  return true;
}

async function refreshLive(paths: string[]) {
  const key = firewallKey();
  if (!paths.length || !key) return 0;
  let done = 0;
  for (let i = 0; i < paths.length; i += 500) {
    const cron = process.env.CRON_SECRET?.trim();
    const res = await fetch(`${SITE}/api/cron/refresh`, {
      method: "POST",
      // Both the firewall key and the cron secret, so either version of the site accepts it.
      headers: { "content-type": "application/json", [KEY_HEADER]: key, ...(cron ? { authorization: `Bearer ${cron}` } : {}) },
      body: JSON.stringify({ paths: paths.slice(i, i + 500) }),
    });
    if (!res.ok) throw new Error(`refresh failed: ${res.status}`);
    done += ((await res.json()) as { refreshed: number }).refreshed;
  }
  return done;
}

async function main() {
  if (!lock()) return console.log(`${stamp()} skipped: the last run is still going`);
  try {
    const { runDueChecks } = await import("../src/lib/career-pages/scheduler");
    const { takeRefreshQueue } = await import("../src/lib/career-pages/jobs");
    const { recordRun } = await import("../src/lib/career-pages/runs");
    const startedAt = new Date();
    const problems: string[] = [];
    let newJobs = 0;
    let companiesAdded = 0;
    const lastSearch = existsSync(DISCOVERED_AT) ? Number(readFileSync(DISCOVERED_AT, "utf8")) : 0;
    const search = Date.now() - lastSearch > DAY - 3_600_000;
    const totals = { checked: 0, published: 0, closed: 0, filled: 0, indexNow: 0, google: 0, errors: 0 };
    // Rounds of checks until nothing is due (a round ends after 10 minutes).
    for (let round = 0; round < 12; round++) {
      const r = await runDueChecks({ budgetMs: 600_000, discoverMs: search && round === 0 ? 120_000 : 0, publishGraceMs: 120_000, concurrency: 8 });
      totals.checked += r.checked;
      totals.published += r.published;
      totals.closed += r.closedJobs;
      totals.filled += r.descriptionsFilled ?? 0;
      totals.indexNow += r.indexNow ?? 0;
      totals.google += r.googleIndexing ?? 0;
      totals.errors += r.errors.length;
      newJobs += r.newJobs;
      companiesAdded += r.discovered?.added ?? 0;
      for (const e of r.errors) problems.push(`${e.company}: ${e.error}`);
      for (const e of r.errors.slice(0, 5)) console.log(`${stamp()}   error ${e.company}: ${e.error}`);
      if (round === 0 && search) writeFileSync(DISCOVERED_AT, String(Date.now()));
      if (!r.stillDue) break;
    }
    const leftover: string[] = existsSync(UNSENT) ? JSON.parse(readFileSync(UNSENT, "utf8")) : [];
    const paths = [...new Set([...leftover, ...takeRefreshQueue()])];
    let refreshed = 0;
    try {
      refreshed = await refreshLive(paths);
      rmSync(UNSENT, { force: true });
    } catch (e) {
      writeFileSync(UNSENT, JSON.stringify(paths));
      console.log(`${stamp()}   ${(e as Error).message}; ${paths.length} page refreshes kept for the next run`);
    }
    console.log(`${stamp()} done ${JSON.stringify({ ...totals, refreshed, searchedForCompanies: search })}`);
    // A record for the admin page's list of runs.
    await recordRun({ source: "mac", startedAt, checked: totals.checked, newJobs, closedJobs: totals.closed, published: totals.published, companiesAdded, problems }).catch((e) =>
      console.log(`${stamp()}   couldn't save the run's record: ${(e as Error).message}`),
    );
  } finally {
    rmSync(LOCK, { force: true });
    await mongoose.disconnect();
  }
}

main().catch((e) => {
  console.error(`${stamp()} failed:`, e);
  process.exit(1);
});
