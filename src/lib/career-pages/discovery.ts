import mongoose from "mongoose";
import { inUsOrCanada } from "@/lib/geo";
import { connectDB } from "@/lib/mongodb";
import { DiscoveredBoard, type IDiscoveredBoard } from "@/models/DiscoveredBoard";
import { MonitoredCompany, type CareerPageType } from "@/models/MonitoredCompany";
import { boardUrl, detectFromUrl } from "./detect";
import { extractJobs } from "./extract";
import { READERS } from "./extract/ats";
import { makeIo } from "./extract/io";
import { inRegion } from "./extract/normalize";
import { defaultDeps, type Deps } from "./http";
import { validateCompany } from "./registry";

// Finds companies to monitor without anyone importing them. Two kinds of public lists on GitHub name them:
//  - job lists (SimplifyJobs' listings, updated daily) link thousands of company job boards;
//  - the Remote In Tech directory (remoteintech/remote-jobs) describes ~900 remote-friendly companies, each with its
//    careers page and the regions it hires in.
// Each new board or company is read once, and the company is added when it has at least one job that may be remote
// and open to the US or Canada. Boards that didn't qualify are read again a month later.

export const DIRECTORY = {
  name: "Remote In Tech directory",
  tree: "https://api.github.com/repos/remoteintech/remote-jobs/git/trees/main?recursive=1",
  file: (slug: string) => `https://raw.githubusercontent.com/remoteintech/remote-jobs/main/src/companies/${encodeURIComponent(slug)}.md`,
};

export const DISCOVERY_SOURCES = [
  { name: "SimplifyJobs new grad", url: "https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json" },
  { name: "SimplifyJobs internships", url: "https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json" },
];
// No cap on how many companies are monitored: every qualifying board found is added.
export const DISCOVERY_TARGET = Number.POSITIVE_INFINITY;
// A company is added when its board has at least this many jobs that may be remote in the US or Canada.
export const MIN_REGION_JOBS = 1;
// Boards that didn't qualify are read again after this long.
const RECHECK_DAYS = 30;
const DAY = 86_400_000;

// ---- Settings ----

const SETTINGS_ID = "career-pages-discovery";
type DiscoverySettings = { _id: string; enabled?: boolean; refreshedAt?: Date; updatedAt?: Date };
function settings() {
  return mongoose.connection.collection<DiscoverySettings>("settings");
}

export async function getDiscovery() {
  await connectDB();
  const doc = await settings().findOne({ _id: SETTINGS_ID });
  return { enabled: doc?.enabled ?? true, refreshedAt: doc?.refreshedAt ?? null, target: DISCOVERY_TARGET };
}

export async function setDiscovery(enabled: boolean) {
  await connectDB();
  await settings().updateOne({ _id: SETTINGS_ID }, { $set: { enabled, updatedAt: new Date() } }, { upsert: true });
  return getDiscovery();
}

// ---- Finding boards ----

export type FoundBoard = { key: string; type: CareerPageType | "directory"; token: string; name: string; source: string; regionHits: number };

// Boards in a list of job links: keeps the systems we can read, the company name seen most, and how many of the
// links were for remote jobs in the US or Canada (those boards are read first).
export function boardsFromLinks(links: { url: string; company: string; locations?: string[] }[], source: string): FoundBoard[] {
  const found = new Map<string, FoundBoard & { names: Map<string, number> }>();
  for (const link of links) {
    if (!link.url || !link.company) continue;
    const d = detectFromUrl(link.url);
    // SmartRecruiters' robots.txt asks bots not to read its job API.
    if (!d.token || !READERS[d.type] || d.type === "smartrecruiters") continue;
    // Greenhouse's own embed and API paths aren't companies.
    if (d.type === "greenhouse" && ["embed", "v1", "api", "js"].includes(d.token.toLowerCase())) continue;
    const key = `${d.type}:${d.token.toLowerCase()}`;
    const entry = found.get(key) ?? { key, type: d.type, token: d.token, name: "", source, regionHits: 0, names: new Map() };
    entry.names.set(link.company.trim(), (entry.names.get(link.company.trim()) ?? 0) + 1);
    if (!link.locations || link.locations.some((l) => /remote/i.test(l) && inUsOrCanada(l))) entry.regionHits++;
    found.set(key, entry);
  }
  return [...found.values()].map(({ names, ...b }) => ({ ...b, name: [...names.entries()].sort((a, z) => z[1] - a[1])[0][0].slice(0, 120) }));
}

type Listing = { company_name?: string; url?: string; locations?: string[] };

// A company file in the directory: its careers page and where it hires, from the front matter.
export function parseDirectoryEntry(md: string): { name: string; careersUrl: string; website: string; region: string; policy: string } | null {
  const fm = md.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!fm) return null;
  const field = (k: string) => (fm[1].match(new RegExp(`^${k}:\\s*"?([^"\\n]*)"?\\s*$`, "m"))?.[1] ?? "").trim();
  return { name: field("title"), careersUrl: field("careers_url"), website: field("website"), region: field("region"), policy: field("remote_policy") };
}

// Regions in the directory that include the US and Canada.
const DIRECTORY_REGIONS = new Set(["worldwide", "americas", "americas-europe", ""]);

// Reads the public lists (at most once a day) and records boards and companies not seen before.
export async function refreshCandidates(deps: Deps = defaultDeps, now = new Date()) {
  await connectDB();
  const { refreshedAt } = await getDiscovery();
  if (refreshedAt && now.getTime() - refreshedAt.getTime() < DAY) return { skipped: true, found: 0, added: 0, errors: [] as string[] };
  const io = makeIo(deps);
  const boards: FoundBoard[] = [];
  const errors: string[] = [];
  for (const src of DISCOVERY_SOURCES) {
    try {
      const list = await io.json<Listing[]>(src.url, { maxBytes: 40_000_000 });
      if (!Array.isArray(list)) throw new Error("not a list");
      boards.push(...boardsFromLinks(list.map((l) => ({ url: l.url ?? "", company: l.company_name ?? "", locations: l.locations })), src.name));
    } catch (err) {
      errors.push(`${src.name}: ${(err as Error).message}`.slice(0, 200));
    }
  }
  // The directory's company files; each is read when its turn comes (verifyCandidates).
  try {
    const tree = await io.json<{ tree?: { path: string }[] }>(DIRECTORY.tree);
    for (const f of tree.tree ?? []) {
      const m = f.path.match(/^src\/companies\/([a-z0-9][a-z0-9-]*)\.md$/);
      if (m) boards.push({ key: `directory:${m[1]}`, type: "directory", token: m[1], name: m[1], source: DIRECTORY.name, regionHits: 3 });
    }
  } catch (err) {
    errors.push(`${DIRECTORY.name}: ${(err as Error).message}`.slice(0, 200));
  }
  let added = 0;
  for (let i = 0; i < boards.length; i += 1000) {
    const res = await DiscoveredBoard.bulkWrite(
      boards.slice(i, i + 1000).map((b) => ({
        updateOne: {
          filter: { key: b.key },
          update: { $setOnInsert: { key: b.key, type: b.type, token: b.token, name: b.name, source: b.source, status: "candidate", foundAt: now }, $max: { regionHits: b.regionHits } },
          upsert: true,
        },
      })),
      { ordered: false }
    );
    added += res.upsertedCount;
  }
  // Only a successful read counts as the day's refresh, so a failed one is tried again next hour.
  if (!errors.length || boards.length) await settings().updateOne({ _id: SETTINGS_ID }, { $set: { refreshedAt: now } }, { upsert: true });
  return { skipped: false, found: boards.length, added, errors };
}

// ---- Checking and adding ----

export type VerifyReport = { checked: number; added: number; names: string[]; tooFew: number; unreadable: number; exists: number; deferred: number; activeCompanies: number };

// Answers that mean "not now" rather than "no": the board waits a day before it's tried again (so the few that always
// say it can't hold up the rest), and after a few of them its system is left alone for the rest of the run.
const NOT_NOW = new Set(["rate_limited", "blocked", "robots_unavailable", "timeout", "network_error", "server_error"]);
const RETRY_AFTER_MS = DAY;
const NOT_NOW_PER_TYPE = 3;
// Every company's Workday board sits behind one bot check, so one refusal speaks for all of them: no other Workday
// board is tried until the refused one may be.
const SHARED_LIMIT_TYPE = "workday";

async function claimNext(now: Date, skipTypes: Set<string>, keys?: RegExp) {
  const recheckBefore = new Date(now.getTime() - RECHECK_DAYS * DAY);
  return (await DiscoveredBoard.findOneAndUpdate(
    {
      ...(skipTypes.size ? { type: { $nin: [...skipTypes] } } : {}),
      ...(keys ? { key: { $regex: keys } } : {}),
      $or: [
        // Also matches boards with no retryAfter.
        { status: "candidate", $or: [{ retryAfter: null }, { retryAfter: { $lte: now } }] },
        { status: { $in: ["too_few", "unreadable"] }, checkedAt: { $lt: recheckBefore } },
        // A check that crashed an hour ago.
        { status: "checking", checkedAt: { $lt: new Date(now.getTime() - 3_600_000) } },
      ],
    },
    { $set: { status: "checking", checkedAt: now } },
    { sort: { regionHits: -1, foundAt: 1 }, returnDocument: "after" }
  ).lean()) as unknown as (IDiscoveredBoard & { _id: mongoose.Types.ObjectId }) | null;
}

// Reads waiting boards until the time budget is spent, adding companies with enough US/Canada jobs, until the
// target number of active companies is reached.
// keys limits the run to candidates whose key matches (the tests use it to stay off real candidates).
export async function verifyCandidates(opts: { budgetMs: number; concurrency?: number; deps?: Deps; now?: Date; keys?: RegExp }): Promise<VerifyReport> {
  await connectDB();
  const deps = opts.deps ?? defaultDeps;
  const started = Date.now();
  const report: VerifyReport = { checked: 0, added: 0, names: [], tooFew: 0, unreadable: 0, exists: 0, deferred: 0, activeCompanies: 0 };
  report.activeCompanies = await MonitoredCompany.countDocuments({ status: "active" });

  const now = opts.now ?? new Date();
  const skipTypes = new Set<string>();
  const notNow = new Map<string, number>();
  const refused = { type: SHARED_LIMIT_TYPE, status: "candidate", retryAfter: { $gt: now }, ...(opts.keys ? { key: { $regex: opts.keys } } : {}) };
  if (await DiscoveredBoard.exists(refused)) skipTypes.add(SHARED_LIMIT_TYPE);
  async function worker() {
    while (Date.now() - started < opts.budgetMs && report.activeCompanies < DISCOVERY_TARGET) {
      const board = await claimNext(now, skipTypes, opts.keys);
      if (!board) return;
      report.checked++;
      const settle = (set: Record<string, unknown>) => DiscoveredBoard.updateOne({ _id: board._id }, { $set: set });
      let name = board.name;
      let url = boardUrl(board.type as CareerPageType, board.token);
      let website = "";
      if (board.type === "directory") {
        // A company in the remote directory: its file says where its careers page is and where it hires.
        const entry = await makeIo(deps)
          .text(DIRECTORY.file(board.token))
          .then(parseDirectoryEntry)
          .catch(() => null);
        if (!entry?.careersUrl || !entry.name) {
          await settle({ status: "unreadable", note: "No careers page in the directory entry." });
          report.unreadable++;
          continue;
        }
        if (!DIRECTORY_REGIONS.has(entry.region) || entry.policy === "hybrid") {
          await settle({ status: "too_few", name: entry.name, note: `Hires in ${entry.region || "?"} (${entry.policy || "?"}).` });
          report.tooFew++;
          continue;
        }
        name = entry.name;
        url = entry.careersUrl;
        website = entry.website;
      }
      const checked = url ? validateCompany({ name, careerPageUrl: url, website }) : null;
      if (!checked?.ok) {
        await settle({ status: "unreadable", note: checked ? checked.error : "No board address for this system." });
        report.unreadable++;
        continue;
      }
      const v = checked.value;
      const nameRe = new RegExp(`^${v.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
      const already = (await MonitoredCompany.findOne({
        $or: [{ careerPageUrl: v.careerPageUrl }, { careerPageType: v.careerPageType, atsToken: v.atsToken }, { name: nameRe }],
      })
        .select("_id")
        .lean()) as { _id: mongoose.Types.ObjectId } | null;
      if (already) {
        await settle({ status: "exists", company: already._id });
        report.exists++;
        continue;
      }
      const x = await extractJobs({ ...v, scrapingMethod: "auto", etag: "", lastModified: "", contentHash: "" }, deps);
      if (NOT_NOW.has(x.outcome)) {
        // A job board's limit applies to every company on it; a company's own site only to itself.
        if (board.type !== "directory") {
          const times = (notNow.get(board.type) ?? 0) + 1;
          notNow.set(board.type, times);
          if (times >= NOT_NOW_PER_TYPE || board.type === SHARED_LIMIT_TYPE) skipTypes.add(board.type);
        }
        // A company's own site that blocks bots stays alone until the next recheck, weeks away; a busy one waits
        // a day.
        if (board.type === "directory" && x.outcome === "blocked") {
          await settle({ status: "unreadable", note: "The site blocks automated visitors." });
          report.unreadable++;
          continue;
        }
        await settle({ status: "candidate", note: `Not now: ${x.outcome}`, retryAfter: new Date(now.getTime() + RETRY_AFTER_MS) });
        report.deferred++;
        continue;
      }
      if (x.outcome !== "ok" || !x.jobs) {
        await settle({ status: "unreadable", note: x.error || x.outcome });
        report.unreadable++;
        continue;
      }
      if (x.detected?.token && (await MonitoredCompany.exists({ careerPageType: x.detected.type, atsToken: x.detected.token }))) {
        await settle({ status: "exists" });
        report.exists++;
        continue;
      }
      const ours = x.jobs.filter(inRegion).length;
      if (ours < MIN_REGION_JOBS) {
        await settle({ status: "too_few", regionJobs: ours, note: `${ours} remote US/Canada jobs open` });
        report.tooFew++;
        continue;
      }
      try {
        // A directory company's own page that embeds a job board is monitored on that board directly.
        const fromBoard = x.detected?.token ? { careerPageType: x.detected.type, atsToken: x.detected.token } : {};
        const doc = await MonitoredCompany.create({ ...v, ...fromBoard, source: "discovered", nextCheckAt: new Date(), notes: `Found in ${board.source}.` });
        await settle({ status: "added", regionJobs: ours, addedAt: new Date(), company: doc._id, note: "" });
        report.added++;
        report.activeCompanies++;
        report.names.push(v.name);
      } catch (err) {
        if ((err as { code?: number })?.code === 11000) {
          await settle({ status: "exists" });
          report.exists++;
        } else {
          await settle({ status: "candidate" });
          throw err;
        }
      }
    }
  }
  await Promise.all(Array.from({ length: opts.concurrency ?? 4 }, worker));
  return report;
}

// One discovery step, for the hourly run: refresh the lists once a day, then check boards with the time given.
export async function discover(opts: { budgetMs: number; deps?: Deps }) {
  const { enabled } = await getDiscovery();
  if (!enabled) return { enabled, refresh: null, verify: null };
  const started = Date.now();
  const refresh = await refreshCandidates(opts.deps);
  const verify = await verifyCandidates({ budgetMs: Math.max(0, opts.budgetMs - (Date.now() - started)), deps: opts.deps });
  return { enabled, refresh, verify };
}

export async function discoveryStats(now = new Date()) {
  await connectDB();
  const [settingsDoc, byStatus, added24h, discovered] = await Promise.all([
    getDiscovery(),
    DiscoveredBoard.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    DiscoveredBoard.countDocuments({ addedAt: { $gte: new Date(now.getTime() - DAY) } }),
    MonitoredCompany.countDocuments({ source: "discovered" }),
  ]);
  const by = Object.fromEntries(byStatus.map((s) => [s._id, s.n]));
  return {
    enabled: settingsDoc.enabled,
    // null: no limit on how many companies are added.
    target: Number.isFinite(settingsDoc.target) ? settingsDoc.target : null,
    refreshedAt: settingsDoc.refreshedAt ? settingsDoc.refreshedAt.toISOString() : null,
    boardsFound: byStatus.reduce((a, s) => a + s.n, 0),
    waiting: (by.candidate ?? 0) + (by.checking ?? 0),
    added24h,
    companiesFound: discovered,
    tooFew: by.too_few ?? 0,
    unreadable: by.unreadable ?? 0,
  };
}
