import mongoose, { type Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/mongodb";
import { annualMin, classifyRemote, parseSalary, salaryFromDescription } from "@/lib/remote";
import { levelOf, rolesOf } from "@/lib/roles";
import { slugify } from "@/lib/text";
import { Job } from "@/models/Job";
import { MonitoredCompany, type CareerPageType, type IMonitoredCompany } from "@/models/MonitoredCompany";
import { TrackedJob, type ITrackedJob } from "@/models/TrackedJob";
import { READERS } from "./extract/ats";
import { makeIo } from "./extract/io";
import { fingerprint, inRegion, roleKey, type ExtractedJob } from "./extract/normalize";
import { defaultDeps, type Deps } from "./http";
import { ensureIdentity } from "./identity";

const DAY = 86_400_000;
// A job posted longer ago than this is probably filled even if the board still lists it.
const MAX_AGE_DAYS = 90;
// Queued jobs not published within this long are dropped.
const QUEUE_DAYS = 14;
// A published job not seen on its board for this long is closed (its company's checks keep failing).
const STALE_DAYS = 7;
// No daily limit: every new remote job is published, as fast as each run's time allows.
export const PUBLISH_PER_DAY = Number.POSITIVE_INFINITY;
// Per company per check; the run's deadline is the real bound. Leftovers are published by the next run.
export const PUBLISH_PER_CHECK = 500;

// ---- Settings ----

const PUBLISH_ID = "career-pages-publish";
function settings() {
  return mongoose.connection.collection<{ _id: string; enabled: boolean; updatedAt: Date }>("settings");
}

// Publishing new jobs is on unless the admin turned it off.
export async function getPublishing() {
  await connectDB();
  const doc = await settings().findOne({ _id: PUBLISH_ID });
  return { enabled: doc ? doc.enabled : true, perDay: PUBLISH_PER_DAY };
}

export async function setPublishing(enabled: boolean) {
  await connectDB();
  await settings().updateOne({ _id: PUBLISH_ID }, { $set: { enabled, updatedAt: new Date() } }, { upsert: true });
  return getPublishing();
}

// ---- Tracking ----

export type SyncCounts = { tracked: number; new: number; changed: number; reopened: number; closed: number; queued: number; suspicious: boolean };
const NO_CHANGE: SyncCounts = { tracked: 0, new: 0, changed: 0, reopened: 0, closed: 0, queued: 0, suspicious: false };

type Tracked = ITrackedJob & { _id: Types.ObjectId };

function fields(job: ExtractedJob) {
  return {
    title: job.title.slice(0, 300),
    url: job.url,
    locations: job.locations.slice(0, 20),
    remote: job.remote,
    department: job.department.slice(0, 200),
    employmentType: job.employmentType.slice(0, 100),
    salary: job.salary.slice(0, 200),
    roleKey: roleKey(job.title),
    fingerprint: fingerprint(job),
    ...(job.postedAt ? { postedAt: job.postedAt } : {}),
  };
}

// Whether a job just seen for the first time is worth publishing.
function publishable(job: ExtractedJob, now: number) {
  const posted = job.postedAt?.getTime();
  if (posted && posted < now - MAX_AGE_DAYS * DAY) return { ok: false, note: "posted long ago" };
  return { ok: true, note: "" };
}

// Whether a tracked job speaks for a published job: the one it made, or another posting of the same role.
function owns(job: Pick<Tracked, "publication" | "note">) {
  return job.publication === "published" || job.note === "same role";
}

// Records what a read found: new jobs that may be remote in the US or Canada (queued for publishing), changed ones,
// and ones gone from a complete read twice in a row, which are closed along with their pages. A read that suddenly
// finds far fewer jobs than before closes nothing: that's more likely a broken page than a hiring freeze.
export async function syncTrackedJobs(
  company: Pick<IMonitoredCompany, "jobsSyncedAt"> & { _id: Types.ObjectId },
  read: { jobs: ExtractedJob[] | null; complete: boolean },
  now = new Date()
): Promise<SyncCounts & { closedSlugs: string[] }> {
  await connectDB();
  if (!read.jobs) {
    await Promise.all([
      TrackedJob.updateMany({ company: company._id, closedAt: null }, { $set: { lastSeenAt: now } }),
      Job.updateMany({ company: company._id, closedAt: null }, { $set: { lastSeenAt: now } }),
    ]);
    return { ...NO_CHANGE, closedSlugs: [] };
  }
  const t = now.getTime();
  const listed = new Set(read.jobs.map((j) => j.externalId));
  const byId = new Map<string, ExtractedJob>();
  for (const j of read.jobs) if (inRegion(j)) byId.set(j.externalId, j);

  const existing = (await TrackedJob.find({ company: company._id }).select("externalId fingerprint closedAt publication jobSlug note missedChecks").lean()) as unknown as Tracked[];
  const known = new Map(existing.map((e) => [e.externalId, e]));
  const counts: SyncCounts = { ...NO_CHANGE, tracked: byId.size };
  const ops: Parameters<typeof TrackedJob.bulkWrite>[0] = [];
  const reopenSlugs: string[] = [];

  for (const [id, job] of byId) {
    const seen = known.get(id);
    if (!seen) {
      counts.new++;
      const { ok, note } = publishable(job, t);
      if (ok) counts.queued++;
      ops.push({
        insertOne: {
          document: {
            company: company._id,
            externalId: id,
            ...fields(job),
            firstSeenAt: now,
            lastSeenAt: now,
            missedChecks: 0,
            publication: ok ? "queued" : "none",
            ...(ok ? { queuedAt: now, description: job.description.slice(0, 20_000) } : {}),
            note,
          },
        },
      });
      continue;
    }
    const set: Record<string, unknown> = { lastSeenAt: now, missedChecks: 0 };
    const unset: Record<string, ""> = {};
    if (seen.closedAt) {
      counts.reopened++;
      unset.closedAt = "";
      if (seen.jobSlug && owns(seen)) reopenSlugs.push(seen.jobSlug);
    }
    const f = fields(job);
    if (f.fingerprint !== seen.fingerprint) {
      counts.changed++;
      Object.assign(set, f, { changedAt: now });
    }
    ops.push({ updateOne: { filter: { _id: seen._id }, update: { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) } } });
  }

  // Jobs no longer listed (or no longer remote here).
  const open = existing.filter((e) => !e.closedAt);
  const gone = open.filter((e) => !listed.has(e.externalId) || !byId.has(e.externalId));
  const stillListed = open.length - gone.length;
  counts.suspicious = (open.length >= 5 && read.jobs.length === 0) || (open.length >= 20 && stillListed < open.length * 0.3);
  if (read.complete && !counts.suspicious) {
    for (const e of gone) {
      const missed = (e.missedChecks ?? 0) + 1;
      ops.push({ updateOne: { filter: { _id: e._id }, update: { $inc: { missedChecks: 1 }, ...(missed >= 2 ? { $set: { closedAt: now, description: "" } } : {}) } } });
    }
  }
  if (ops.length) await TrackedJob.bulkWrite(ops, { ordered: false });

  // Two misses in a row close a job (the count is read back after the update).
  const closing: Tracked[] = [];
  if (read.complete && !counts.suspicious && gone.length) {
    const closed = (await TrackedJob.find({ _id: { $in: gone.map((g) => g._id) }, closedAt: now }).select("jobSlug publication note").lean()) as unknown as Tracked[];
    closing.push(...closed);
    counts.closed = closed.length;
  }

  // A page closes once no open posting of this company still points at it.
  const slugs = [...new Set(closing.filter((c) => c.jobSlug && owns(c)).map((c) => c.jobSlug!))];
  let closedSlugs: string[] = [];
  if (slugs.length) {
    const stillOpen = new Set(
      ((await TrackedJob.find({ company: company._id, jobSlug: { $in: slugs }, closedAt: null }).select("jobSlug").lean()) as unknown as Tracked[]).map((j) => j.jobSlug)
    );
    closedSlugs = slugs.filter((s) => !stillOpen.has(s));
    if (closedSlugs.length) await Job.updateMany({ slug: { $in: closedSlugs }, closedAt: null }, { $set: { closedAt: now } });
  }
  if (reopenSlugs.length) await Job.updateMany({ slug: { $in: reopenSlugs }, closedAt: { $exists: true } }, { $unset: { closedAt: "" }, $set: { lastSeenAt: now } });
  await Job.updateMany({ company: company._id, closedAt: null }, { $set: { lastSeenAt: now } });

  await MonitoredCompany.updateOne({ _id: company._id, jobsSyncedAt: null }, { $set: { jobsSyncedAt: now } });
  return { ...counts, closedSlugs: [...closedSlugs, ...reopenSlugs] };
}

// ---- Publishing ----

export const SOURCE_LABEL: Partial<Record<CareerPageType, string>> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  smartrecruiters: "SmartRecruiters",
  workday: "Workday",
  workable: "Workable",
  recruitee: "Recruitee",
  bamboohr: "BambooHR",
  personio: "Personio",
  jsonld: "Company career page",
};

// The start of a description, ending at a paragraph or sentence.
export function snippetOf(text: string, max = 1500) {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf("\n\n"), cut.lastIndexOf(". ") + 1);
  return (end > max * 0.5 ? cut.slice(0, end) : cut).trim();
}

// A job's address: its title and company, plus the end of its tracking id so two postings never share one.
export function jobSlug(title: string, company: string, id: Types.ObjectId | string) {
  const base = slugify(`${title} ${company}`).slice(0, 90).replace(/-+$/, "");
  return `${base}-${String(id).slice(-6)}`;
}

type PublishOptions = {
  // Only this company's queue.
  company?: Types.ObjectId;
  limit: number;
  deps?: Deps;
  now?: Date;
  // Look up company websites and logos for newly published companies (off in tests).
  logos?: boolean;
  // Stop publishing at this time (ms since epoch); what's left stays queued for the next run.
  deadline?: number;
};

export type PublishCounts = { published: number; duplicates: number; skipped: number; slugs: string[]; leftToday: number; enabled: boolean; reasons: Record<string, number> };

type CompanyDoc = IMonitoredCompany & { _id: Types.ObjectId };

// Publishes queued jobs, newest first: reads each one's description (when its board lists without one), runs the
// full remote check on it, and skips a role the company already has published. No AI is involved.
export async function publishQueued(opts: PublishOptions): Promise<PublishCounts> {
  await connectDB();
  const now = opts.now ?? new Date();
  const deps = opts.deps ?? defaultDeps;
  const { enabled } = await getPublishing();
  const counts: PublishCounts = { published: 0, duplicates: 0, skipped: 0, slugs: [], leftToday: 0, enabled, reasons: {} };
  // Tidy the queue: drop stale entries and release any a crashed run left claimed.
  await Promise.all([
    TrackedJob.updateMany({ publication: "queued", queuedAt: { $lt: new Date(now.getTime() - QUEUE_DAYS * DAY) } }, { $set: { publication: "expired", description: "" } }),
    TrackedJob.updateMany({ publication: "publishing", queuedAt: { $lt: new Date(now.getTime() - 15 * 60_000) } }, { $set: { publication: "queued" } }),
  ]);
  const today = await TrackedJob.countDocuments({ publishedAt: { $gte: new Date(now.getTime() - DAY) } });
  counts.leftToday = Math.max(0, PUBLISH_PER_DAY - today);
  if (!enabled) return counts;
  let budget = Math.min(opts.limit, counts.leftToday);
  if (budget <= 0) return counts;

  const queued = (await TrackedJob.find({ publication: "queued", closedAt: null, ...(opts.company ? { company: opts.company } : {}) })
    .sort({ postedAt: -1, queuedAt: -1 })
    .limit(Math.min(budget * 3, 5000))
    .lean()) as unknown as Tracked[];
  const companies = new Map(
    ((await MonitoredCompany.find({ _id: { $in: [...new Set(queued.map((q) => String(q.company)))] } }).lean()) as unknown as CompanyDoc[]).map((c) => [String(c._id), c])
  );
  const ios = new Map<string, ReturnType<typeof makeIo>>();
  const identified = new Set<string>();
  const unreadable = new Set<string>();

  for (const q of queued) {
    if (budget <= 0 || (opts.deadline && Date.now() > opts.deadline)) break;
    const company = companies.get(String(q.company));
    if (!company) continue;
    // Claim it, so two runs never publish the same job.
    const claimed = await TrackedJob.updateOne({ _id: q._id, publication: "queued" }, { $set: { publication: "publishing", queuedAt: now } });
    if (!claimed.modifiedCount) continue;
    const settle = (set: Record<string, unknown>) => TrackedJob.updateOne({ _id: q._id }, { $set: { description: "", ...set } });
    const skip = async (note: string, extra: Record<string, unknown> = {}) => {
      await settle({ publication: "skipped", note, ...extra });
      counts.skipped++;
      counts.reasons[note] = (counts.reasons[note] ?? 0) + 1;
    };

    // The same role posted twice (once for the US, once for Canada): one page, open to both.
    const sameRole = (await Job.findOne({ company: q.company, roleKey: q.roleKey, closedAt: null }).select("slug").lean()) as { slug: string } | null;

    // Read what the list left out: the description, and on some boards the places.
    const job: ExtractedJob = {
      externalId: q.externalId,
      title: q.title,
      url: q.url,
      locations: q.locations,
      remote: q.remote,
      department: q.department,
      employmentType: q.employmentType,
      postedAt: q.postedAt ?? null,
      description: q.description,
      salary: q.salary,
    };
    const reader = READERS[company.careerPageType];
    const key = String(company._id);
    const canDescribe = Boolean(reader?.describe && company.atsToken);
    if (canDescribe && (!job.description || !job.locations.length)) {
      // A board that just refused a read (often "slow down") isn't asked again this run.
      const more = unreadable.has(key)
        ? null
        : await (async () => {
            if (!ios.has(key)) ios.set(key, makeIo(deps));
            return reader!.describe!(job, company.atsToken!, ios.get(key)!).catch(() => null);
          })();
      if (more) Object.assign(job, more);
      else unreadable.add(key);
    }
    // Google drops job postings without a description, so none is published without one: a board that can be asked
    // again keeps the job queued for a later run (the queue lets go of it after QUEUE_DAYS); one that can't is skipped.
    if (!job.description.trim()) {
      if (canDescribe) {
        await TrackedJob.updateOne({ _id: q._id }, { $set: { publication: "queued" } });
        counts.reasons["description not read yet"] = (counts.reasons["description not read yet"] ?? 0) + 1;
      } else {
        await skip("no description");
      }
      continue;
    }
    const verdict = classifyRemote({ title: job.title, locations: job.locations, remote: job.remote, description: job.description, salary: job.salary });
    if (verdict.status !== "remote") {
      await skip(verdict.status === "maybe" ? "no description to check" : verdict.reason, { locations: job.locations });
      continue;
    }
    const { info } = verdict;

    if (sameRole) {
      await Job.updateOne({ slug: sameRole.slug }, { $addToSet: { countries: { $each: info.countries } } });
      await settle({ publication: "duplicate", jobSlug: sameRole.slug, note: "same role" });
      counts.duplicates++;
      continue;
    }

    if (opts.logos !== false && !identified.has(String(company._id))) {
      identified.add(String(company._id));
      Object.assign(company, await ensureIdentity(company, deps).catch(() => ({})));
    }

    const currency = info.countries.length === 1 && info.countries[0] === "CA" ? "CAD" : "USD";
    const salary = parseSalary(job.salary, currency) ?? salaryFromDescription(job.description, currency);
    const slug = jobSlug(job.title, company.name, q._id);
    try {
      await Job.create({
        slug,
        tracked: q._id,
        company: company._id,
        companyName: company.name,
        companySlug: slugify(company.name),
        companyDomain: company.domain ?? "",
        companyLogo: company.logo ?? "",
        title: job.title,
        roleKey: q.roleKey,
        applyUrl: job.url,
        description: job.description.slice(0, 20_000),
        department: job.department,
        employmentType: job.employmentType,
        roles: rolesOf(job.title),
        level: levelOf(job.title),
        countries: info.countries,
        regions: info.regions,
        timeZones: info.timeZones,
        locationLabel: info.label,
        locations: job.locations,
        salaryText: job.salary,
        ...(salary ? { salaryMin: salary.min, salaryMax: salary.max, salaryCurrency: salary.currency, salaryUnit: salary.unit } : {}),
        salaryAnnualMin: annualMin(salary),
        source: SOURCE_LABEL[company.careerPageType] ?? "Company career page",
        postedAt: job.postedAt ?? q.firstSeenAt ?? now,
        publishedAt: now,
        lastSeenAt: now,
      });
    } catch (err) {
      if ((err as { code?: number })?.code === 11000) {
        await settle({ publication: "duplicate", note: "already published" });
        counts.duplicates++;
      } else {
        await TrackedJob.updateOne({ _id: q._id }, { $set: { publication: "queued" } });
      }
      continue;
    }
    await settle({ publication: "published", publishedAt: now, jobSlug: slug, locations: job.locations, note: "" });
    counts.published++;
    counts.slugs.push(slug);
    budget--;
  }
  counts.leftToday = Math.max(0, counts.leftToday - counts.published);
  return counts;
}

// Open jobs published without a description (their board refused the read at the time, before publishing waited
// for one): a few each run, each asked for again at most once a day, leaving a board alone for the rest of the run
// once it refuses. A job whose description shows it isn't remote here after all is closed.
export async function fillDescriptions(opts: { limit: number; deps?: Deps; deadline?: number; now?: Date; company?: Types.ObjectId }) {
  await connectDB();
  const now = opts.now ?? new Date();
  const deps = opts.deps ?? defaultDeps;
  type Row = { _id: Types.ObjectId; slug: string; tracked: Types.ObjectId; company: Types.ObjectId; title: string; locations: string[]; applyUrl: string; salaryMin?: number; countries: string[] };
  const rows = (await Job.find({
    ...(opts.company ? { company: opts.company } : {}),
    closedAt: null,
    description: { $in: ["", null] },
    $or: [{ descriptionTriedAt: null }, { descriptionTriedAt: { $lt: new Date(now.getTime() - DAY) } }],
  })
    .select("slug tracked company title locations applyUrl salaryMin countries")
    .limit(opts.limit)
    .lean()) as unknown as Row[];
  const done = { filled: 0, closed: [] as string[], slugs: [] as string[] };
  const ios = new Map<string, ReturnType<typeof makeIo>>();
  const refused = new Set<string>();
  for (const row of rows) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    const key = String(row.company);
    if (refused.has(key)) continue;
    await Job.updateOne({ _id: row._id }, { $set: { descriptionTriedAt: now } });
    const [company, t] = await Promise.all([
      MonitoredCompany.findById(row.company).select("careerPageType atsToken").lean() as Promise<{ careerPageType: CareerPageType; atsToken?: string } | null>,
      TrackedJob.findById(row.tracked).select("externalId remote department employmentType").lean() as Promise<Pick<ITrackedJob, "externalId" | "remote" | "department" | "employmentType"> | null>,
    ]);
    const reader = company && READERS[company.careerPageType];
    if (!company?.atsToken || !reader?.describe || !t) continue;
    if (!ios.has(key)) ios.set(key, makeIo(deps));
    const job: ExtractedJob = { externalId: t.externalId, title: row.title, url: row.applyUrl, locations: row.locations, remote: t.remote, department: t.department, employmentType: t.employmentType, postedAt: null, description: "", salary: "" };
    const more = await reader.describe(job, company.atsToken, ios.get(key)!).catch(() => null);
    if (!more) {
      refused.add(key);
      continue;
    }
    const description = (more.description ?? "").slice(0, 20_000);
    if (!description.trim()) continue;
    const verdict = classifyRemote({ title: row.title, locations: more.locations ?? row.locations, remote: t.remote, description, salary: "" });
    if (verdict.status === "reject") {
      await Job.updateOne({ _id: row._id }, { $set: { closedAt: now, description } });
      await TrackedJob.updateOne({ _id: row.tracked }, { $set: { publication: "skipped", note: verdict.reason } });
      done.closed.push(row.slug);
      continue;
    }
    const currency = row.countries.length === 1 && row.countries[0] === "CA" ? "CAD" : "USD";
    const salary = row.salaryMin == null ? salaryFromDescription(description, currency) : null;
    await Job.updateOne(
      { _id: row._id },
      { $set: { description, ...(salary ? { salaryMin: salary.min, salaryMax: salary.max, salaryCurrency: salary.currency, salaryUnit: salary.unit, salaryAnnualMin: annualMin(salary) } : {}) } }
    );
    done.filled++;
    done.slugs.push(row.slug);
  }
  return done;
}

// Closes published jobs whose board hasn't listed them for a week (their company's checks keep failing, or it was
// removed), so no page shows a job that may be gone.
export async function closeStaleJobs(now = new Date()) {
  await connectDB();
  const stale = (await Job.find({ closedAt: null, lastSeenAt: { $lt: new Date(now.getTime() - STALE_DAYS * DAY) } }).select("slug").lean()) as unknown as { slug: string }[];
  if (stale.length) await Job.updateMany({ slug: { $in: stale.map((s) => s.slug) } }, { $set: { closedAt: now } });
  return stale.map((s) => s.slug);
}

// Refreshes the saved copies of job pages that changed (closed, reopened or given their description), so each
// shows its new state on its next visit. Only those pages: marking the whole site stale each run made every visit
// and crawl rebuild a page, which is what Vercel bills for. A newly published job needs nothing (its page was never
// saved), and list and company pages refresh themselves hourly (their revalidate). Harmless outside a request
// (tests, scripts): there the paths are kept for takeRefreshQueue, and the local runner (scripts/local-cron.ts) asks
// the live site to refresh them (api/cron/refresh).
const refreshQueue = new Set<string>();
export function refreshJobPages(slugs: string[]) {
  for (const slug of new Set(slugs)) {
    const path = `/jobs/${slug}`;
    try {
      revalidatePath(path);
    } catch {
      // not in a request
      refreshQueue.add(path);
    }
  }
}

export function takeRefreshQueue(): string[] {
  const paths = [...refreshQueue];
  refreshQueue.clear();
  return paths;
}
