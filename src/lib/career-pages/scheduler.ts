import { notifyGoogle } from "@/lib/google-indexing";
import { pingIndexNow } from "@/lib/indexnow";
import { connectDB } from "@/lib/mongodb";
import { Job } from "@/models/Job";
import { MonitoredCompany } from "@/models/MonitoredCompany";
import { checkCompany } from "./check";
import { defaultDeps, type Deps } from "./http";
import { discover } from "./discovery";
import { ensureIdentity } from "./identity";
import { closeStaleJobs, fillDescriptions, publishQueued, refreshJobPages } from "./jobs";

const LEASE_MS = 10 * 60_000;
// Companies without a logo looked up at the end of each run.
const LOGO_CATCH_UP = 6;
// Jobs published without a description, asked for again each run.
const DESCRIPTION_CATCH_UP = 60;
const DESCRIPTION_MS = 150_000;

export type RunReport = {
  checked: number;
  outcomes: Record<string, number>;
  jobsFound: number;
  newJobs: number;
  closedJobs: number;
  published: number;
  duplicates: number;
  errors: { company: string; error: string }[];
  // Companies still due when the run stopped (picked up next hour).
  stillDue: number;
  // Companies found and added automatically this run.
  discovered: { checked: number; added: number; names: string[] } | null;
  // Pages added or removed this run that search engines were told about through IndexNow, and new job pages
  // Google was asked to crawl through its Indexing API.
  indexNow?: number;
  googleIndexing?: number;
  // Jobs published without a description that got theirs this run.
  descriptionsFilled?: number;
  durationMs: number;
};

// Every company's Workday board sits behind one shared limit, so a "slow down" there is about this computer, not the
// company. After this many in a row, the Workday companies due soon are all left alone for a few hours: asking each in
// turn would prolong the limit, and count as a failure of every one of them until they're marked failed.
const SHARED_LIMIT_TYPE = "workday";
const SLOW_DOWNS_IN_A_ROW = 3;
const REST_MS = 3 * 3_600_000;

async function restSharedLimit(only?: string[]) {
  const until = new Date(Date.now() + REST_MS);
  const r = await MonitoredCompany.updateMany(
    { status: "active", careerPageType: SHARED_LIMIT_TYPE, nextCheckAt: { $lt: until }, ...(only ? { _id: { $in: only } } : {}) },
    { $set: { nextCheckAt: until } }
  );
  return r.modifiedCount;
}

// Takes the most overdue active company no other run holds, and holds it for ten minutes.
async function claim(now: Date, only?: string[], skipType?: string) {
  return (await MonitoredCompany.findOneAndUpdate(
    {
      status: "active",
      nextCheckAt: { $lte: now },
      $or: [{ leaseUntil: null }, { leaseUntil: { $lt: now } }],
      ...(only ? { _id: { $in: only } } : {}),
      ...(skipType ? { careerPageType: { $ne: skipType } } : {}),
    },
    { $set: { leaseUntil: new Date(now.getTime() + LEASE_MS) } },
    { sort: { nextCheckAt: 1 }, returnDocument: "after" }
  )
    .select("_id name careerPageType")
    .lean()) as { _id: unknown; name: string; careerPageType: string } | null;
}

// Checks every company that's due, a few at a time, until the time budget is spent; then publishes queued jobs
// with what's left of the day's allowance. Runs in a daily batch; a company not reached this part is first in line next part.
// No new check starts after budgetMs, discovery has the next discoverMs, and publishing (the slow part: each job's description is read from its
// board) stops publishGraceMs later, leaving the rest queued, so a run ends well within Vercel's 300-second limit.
export async function runDueChecks(
  // only: just these companies (tests and trial runs).
  // discoverMs: time for finding new companies after the checks (0 turns it off for this run).
  opts: { budgetMs?: number; discoverMs?: number; publishGraceMs?: number; concurrency?: number; publishLimit?: number; logos?: boolean; only?: string[] } = {},
  deps: Deps = defaultDeps
): Promise<RunReport> {
  const { budgetMs = 150_000, discoverMs = 50_000, publishGraceMs = 40_000, concurrency = 6, publishLimit = 5_000, logos = true } = opts;
  await connectDB();
  const started = Date.now();
  const deadline = started + budgetMs + discoverMs + publishGraceMs;
  const report: RunReport = { checked: 0, outcomes: {}, jobsFound: 0, newJobs: 0, closedJobs: 0, published: 0, duplicates: 0, errors: [], stillDue: 0, discovered: null, durationMs: 0 };

  // Jobs published without a description first, for at most DESCRIPTION_MS: publishing below uses whatever time is
  // left, so anything after it could find none. With nothing to fill this takes no time.
  let described: { filled: number; closed: string[]; slugs: string[] } = { filled: 0, closed: [], slugs: [] };
  if (!opts.only) {
    try {
      described = await fillDescriptions({ limit: DESCRIPTION_CATCH_UP, deps, deadline: Date.now() + DESCRIPTION_MS });
      if (described.filled) report.descriptionsFilled = described.filled;
      report.closedJobs += described.closed.length;
    } catch (err) {
      report.errors.push({ company: "(descriptions)", error: String((err as Error)?.message ?? err).slice(0, 300) });
    }
  }

  let slowDowns = 0;
  // Only the first worker reads Workday boards: they're read through one slow lane (a request every 2 seconds), so
  // a second worker there would only wait in it while other companies wait for a worker.
  async function worker(_: unknown, i: number) {
    while (Date.now() - started < budgetMs) {
      const company = await claim(new Date(), opts.only, i === 0 ? undefined : SHARED_LIMIT_TYPE);
      if (!company) return;
      try {
        const r = await checkCompany(String(company._id), { trigger: "scheduled", logos, deadline }, deps);
        if ("result" in r) {
          report.checked++;
          report.outcomes[r.result.outcome] = (report.outcomes[r.result.outcome] ?? 0) + 1;
          report.jobsFound += r.result.jobsFound;
          report.newJobs += r.result.newJobs;
          report.closedJobs += r.result.closedJobs;
          report.published += r.result.published;
          report.duplicates += r.result.duplicates;
          if (company.careerPageType === SHARED_LIMIT_TYPE) {
            slowDowns = r.result.outcome === "rate_limited" ? slowDowns + 1 : 0;
            if (slowDowns === SLOW_DOWNS_IN_A_ROW) {
              const resting = await restSharedLimit(opts.only);
              report.errors.push({ company: "(Workday)", error: `Workday asked us to slow down, so ${resting} Workday companies wait 3 hours.` });
            }
          }
        }
      } catch (err) {
        // Something unexpected (not a site's failure, which checkCompany records): try again in an hour.
        report.errors.push({ company: company.name, error: String((err as Error)?.message ?? err).slice(0, 300) });
        await MonitoredCompany.updateOne({ _id: company._id }, { $set: { nextCheckAt: new Date(Date.now() + 3_600_000) } });
      } finally {
        await MonitoredCompany.updateOne({ _id: company._id }, { $unset: { leaseUntil: "" } });
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));

  // Companies to add: found in public job lists and checked for US/Canada jobs. New ones are checked next run.
  if (discoverMs > 0 && !opts.only) {
    try {
      const d = await discover({ budgetMs: Math.max(0, started + budgetMs + discoverMs - Date.now()), deps });
      if (d.verify) report.discovered = { checked: d.verify.checked, added: d.verify.added, names: d.verify.names.slice(0, 50) };
    } catch (err) {
      report.errors.push({ company: "(finding new companies)", error: String((err as Error)?.message ?? err).slice(0, 300) });
    }
  }

  // Jobs left in the queue by the per-company limit, or by earlier runs.
  const pub = await publishQueued({ limit: publishLimit, deps, logos, deadline });
  report.published += pub.published;
  report.duplicates += pub.duplicates;
  const stale = await closeStaleJobs();
  report.closedJobs += stale.length;
  refreshJobPages([...stale, ...described.closed, ...described.slugs]);

  // Companies whose jobs show without a logo: a few each run, while time is left. Publishing looks a company up when
  // it publishes, but one that stopped publishing (or was added before a lookup existed) would otherwise wait.
  if (logos && !opts.only) {
    try {
      const weekAgo = new Date(Date.now() - 7 * 86_400_000);
      const missing = await MonitoredCompany.find({
        status: "active",
        logo: { $in: ["", null] },
        $or: [{ identityCheckedAt: null }, { identityCheckedAt: { $lt: weekAgo } }, { domain: { $nin: ["", null] }, iconCheckedAt: null }],
      })
        .limit(LOGO_CATCH_UP)
        .lean();
      for (const company of missing) {
        if (Date.now() > deadline) break;
        await ensureIdentity(company as never, deps).catch(() => ({}));
      }
    } catch (err) {
      report.errors.push({ company: "(logos)", error: String((err as Error)?.message ?? err).slice(0, 300) });
    }
  }

  // Every job page published or closed during the run, and its company's page, for the search engines.
  try {
    const since = new Date(started);
    const changed = (await Job.find({ $or: [{ publishedAt: { $gte: since } }, { closedAt: { $gte: since } }] })
      .select("slug companySlug publishedAt closedAt")
      .lean()) as unknown as { slug: string; companySlug?: string; publishedAt?: Date; closedAt?: Date }[];
    const paths = changed.flatMap((j) => [`/jobs/${j.slug}`, ...(j.companySlug ? [`/companies/${j.companySlug}`] : [])]);
    const sent = await pingIndexNow(paths);
    if (sent.sent) report.indexNow = sent.sent;
    if (sent.error) report.errors.push({ company: "(IndexNow)", error: sent.error });
    const fresh = changed
      .filter((j) => !j.closedAt && j.publishedAt && j.publishedAt >= since)
      .sort((a, b) => +b.publishedAt! - +a.publishedAt!)
      .map((j) => `/jobs/${j.slug}`);
    const google = await notifyGoogle(fresh);
    if (google.sent) report.googleIndexing = google.sent;
    if (google.error) report.errors.push({ company: "(Google Indexing API)", error: google.error });
  } catch (err) {
    report.errors.push({ company: "(IndexNow)", error: String((err as Error)?.message ?? err).slice(0, 300) });
  }

  report.stillDue = await MonitoredCompany.countDocuments({ status: "active", nextCheckAt: { $lte: new Date() } });
  report.durationMs = Date.now() - started;
  return report;
}
