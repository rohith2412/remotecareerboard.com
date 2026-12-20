// What the pages read: open jobs by filter, one job, companies, and counts for the list pages and the sitemap.
import { cache } from "react";
import { connectDB } from "./mongodb";
import type { Filters } from "./landings";
import { escapeRegex } from "./text";
import { Job, type IJob } from "@/models/Job";

export const PAGE_SIZE = 30;
const DAY = 86_400_000;

export type JobCard = {
  slug: string;
  title: string;
  companyName: string;
  companySlug: string;
  companyLogo: string;
  locationLabel: string;
  countries: string[];
  regions: string[];
  timeZones: string[];
  level: string;
  roles: string[];
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  salaryUnit?: string;
  postedAt: string;
};

export type FullJob = JobCard & {
  description: string;
  applyUrl: string;
  companyDomain: string;
  department: string;
  employmentType: string;
  source: string;
  lastSeenAt: string;
  closed: boolean;
};

const CARD_FIELDS = "slug title companyName companySlug companyLogo locationLabel countries regions timeZones level roles salaryMin salaryMax salaryCurrency salaryUnit postedAt";

type JobDoc = IJob & { _id: unknown };

function toCard(j: JobDoc): JobCard {
  return {
    slug: j.slug,
    title: j.title,
    companyName: j.companyName,
    companySlug: j.companySlug,
    companyLogo: j.companyLogo ?? "",
    locationLabel: j.locationLabel,
    countries: j.countries ?? [],
    regions: j.regions ?? [],
    timeZones: j.timeZones ?? [],
    level: j.level,
    roles: j.roles ?? [],
    salaryMin: j.salaryMin ?? undefined,
    salaryMax: j.salaryMax ?? undefined,
    salaryCurrency: j.salaryCurrency ?? undefined,
    salaryUnit: j.salaryUnit ?? undefined,
    postedAt: new Date(j.postedAt).toISOString(),
  };
}

// The database condition for a set of filters, over open jobs only.
export function jobQuery(f: Filters, now = Date.now()): Record<string, unknown> {
  const and: Record<string, unknown>[] = [{ closedAt: null }];
  if (f.country === "both") and.push({ countries: { $all: ["US", "CA"] } });
  else if (f.country) and.push({ countries: f.country });
  if (f.tz) and.push(f.tzStrict ? { timeZones: f.tz } : { timeZones: { $in: [f.tz, "any"] } });
  if (f.role) and.push({ roles: f.role });
  if (f.level) and.push({ level: f.level });
  if (f.salary) and.push({ salaryAnnualMin: { $gte: f.salary } });
  if (f.posted) and.push({ postedAt: { $gte: new Date(now - f.posted * DAY) } });
  if (f.company) and.push({ companySlug: f.company });
  const q = (f.q ?? "").trim().slice(0, 80);
  if (q) {
    const re = new RegExp(q.split(/\s+/).map(escapeRegex).join(".*"), "i");
    and.push({ $or: [{ title: re }, { companyName: re }] });
  }
  return and.length === 1 ? and[0] : { $and: and };
}

export const searchJobs = cache(async (f: Filters, page = 1, pageSize = PAGE_SIZE): Promise<{ jobs: JobCard[]; total: number }> => {
  await connectDB();
  const query = jobQuery(f);
  const [docs, total] = await Promise.all([
    Job.find(query).sort({ postedAt: -1, _id: -1 }).skip((Math.max(1, page) - 1) * pageSize).limit(pageSize).select(CARD_FIELDS).lean(),
    Job.countDocuments(query),
  ]);
  return { jobs: (docs as unknown as JobDoc[]).map(toCard), total };
});

export const countJobs = cache(async (f: Filters) => {
  await connectDB();
  return Job.countDocuments(jobQuery(f));
});

// One job, open or closed (a closed job's page is gone; the caller decides).
export const getJob = cache(async (slug: string): Promise<FullJob | null> => {
  await connectDB();
  const j = (await Job.findOne({ slug }).lean()) as JobDoc | null;
  if (!j) return null;
  return {
    ...toCard(j),
    description: j.description,
    applyUrl: j.applyUrl,
    companyDomain: j.companyDomain ?? "",
    department: j.department ?? "",
    employmentType: j.employmentType ?? "",
    source: j.source ?? "",
    lastSeenAt: new Date(j.lastSeenAt).toISOString(),
    closed: Boolean(j.closedAt),
  };
});

// Open jobs like this one: same role at other companies first.
export const relatedJobs = cache(async (job: Pick<FullJob, "slug" | "roles" | "companySlug">, limit = 6): Promise<JobCard[]> => {
  await connectDB();
  const docs = (await Job.find({ closedAt: null, slug: { $ne: job.slug }, ...(job.roles.length ? { roles: { $in: job.roles } } : {}), companySlug: { $ne: job.companySlug } })
    .sort({ postedAt: -1 })
    .limit(limit)
    .select(CARD_FIELDS)
    .lean()) as unknown as JobDoc[];
  return docs.map(toCard);
});

// Counts of open jobs per role, country and time zone (the home page and the related links on list pages).
export const facetCounts = cache(async (f: Filters = {}) => {
  await connectDB();
  const [row] = await Job.aggregate<{ roles: { _id: string; n: number }[]; countries: { _id: string; n: number }[]; zones: { _id: string; n: number }[]; levels: { _id: string; n: number }[]; total: { n: number }[]; salary: { n: number }[] }>([
    { $match: jobQuery(f) },
    {
      $facet: {
        roles: [{ $unwind: "$roles" }, { $group: { _id: "$roles", n: { $sum: 1 } } }],
        countries: [{ $unwind: "$countries" }, { $group: { _id: "$countries", n: { $sum: 1 } } }],
        zones: [{ $unwind: "$timeZones" }, { $group: { _id: "$timeZones", n: { $sum: 1 } } }],
        levels: [{ $group: { _id: "$level", n: { $sum: 1 } } }],
        total: [{ $count: "n" }],
        salary: [{ $match: { salaryAnnualMin: { $gt: 0 } } }, { $count: "n" }],
      },
    },
  ]);
  const map = (list: { _id: string; n: number }[] = []) => Object.fromEntries(list.map((x) => [x._id, x.n])) as Record<string, number>;
  return {
    total: row?.total[0]?.n ?? 0,
    withSalary: row?.salary[0]?.n ?? 0,
    roles: map(row?.roles),
    countries: map(row?.countries),
    zones: map(row?.zones),
    levels: map(row?.levels),
  };
});

export type CompanySummary = { slug: string; name: string; logo: string; domain: string; jobs: number; latest: string };

// Companies with open remote jobs, most jobs first.
export const listCompanies = cache(async (limit = 2000): Promise<CompanySummary[]> => {
  await connectDB();
  const rows = await Job.aggregate<{ _id: string; name: string; logo: string; domain: string; jobs: number; latest: Date }>([
    { $match: { closedAt: null } },
    { $sort: { postedAt: -1 } },
    { $group: { _id: "$companySlug", name: { $first: "$companyName" }, logo: { $max: "$companyLogo" }, domain: { $max: "$companyDomain" }, jobs: { $sum: 1 }, latest: { $first: "$postedAt" } } },
    { $sort: { jobs: -1, _id: 1 } },
    { $limit: limit },
  ]);
  return rows.map((r) => ({ slug: r._id, name: r.name, logo: r.logo ?? "", domain: r.domain ?? "", jobs: r.jobs, latest: new Date(r.latest).toISOString() }));
});

export const getCompany = cache(async (slug: string): Promise<(CompanySummary & { jobList: JobCard[] }) | null> => {
  await connectDB();
  const docs = (await Job.find({ companySlug: slug, closedAt: null }).sort({ postedAt: -1 }).limit(500).select(`${CARD_FIELDS} companyDomain`).lean()) as unknown as JobDoc[];
  if (!docs.length) return null;
  return {
    slug,
    name: docs[0].companyName,
    logo: docs.find((d) => d.companyLogo)?.companyLogo ?? "",
    domain: docs.find((d) => d.companyDomain)?.companyDomain ?? "",
    jobs: docs.length,
    latest: new Date(docs[0].postedAt).toISOString(),
    jobList: docs.map(toCard),
  };
});

// ---- Sitemap ----

export const SITEMAP_CHUNK = 22_000;

export async function openJobCount() {
  await connectDB();
  return Job.countDocuments({ closedAt: null });
}

// Open jobs for one sitemap file, oldest first so each file's contents stay stable as new jobs arrive.
export async function sitemapJobs(chunk: number) {
  await connectDB();
  // Sorted by _id (always indexed, and new jobs come last so earlier files stay stable): sorting by a field without
  // an index makes MongoDB sort every job in memory, which fails past its 32 MB limit.
  const docs = (await Job.find({ closedAt: null })
    .sort({ _id: 1 })
    .skip(chunk * SITEMAP_CHUNK)
    .limit(SITEMAP_CHUNK)
    .select("slug lastSeenAt postedAt")
    .lean()) as unknown as { slug: string; postedAt: Date }[];
  return docs.map((d) => ({ slug: d.slug, lastModified: d.postedAt }));
}

// A user's saved jobs that are still open, in the order saved, and how many have closed since.
export async function savedJobs(uid: string): Promise<{ open: JobCard[]; closed: number }> {
  await connectDB();
  const { User } = await import("@/models/User");
  const user = (await User.findById(uid).select("savedJobs").lean()) as { savedJobs?: string[] } | null;
  const slugs = user?.savedJobs ?? [];
  if (!slugs.length) return { open: [], closed: 0 };
  const docs = (await Job.find({ slug: { $in: slugs }, closedAt: null }).select(CARD_FIELDS).lean()) as unknown as JobDoc[];
  const bySlug = new Map(docs.map((d) => [d.slug, toCard(d)]));
  const open = slugs.map((s) => bySlug.get(s)).filter((j): j is JobCard => Boolean(j));
  return { open, closed: slugs.length - open.length };
}
