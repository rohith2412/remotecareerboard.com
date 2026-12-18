import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { resetHostSpacing } from "../fetcher";
import { clearRobotsCache } from "../robots";
import { fakeDeps, json } from "./fakes";

// Tracking, checking for remote, publishing and closing jobs in the demo database (npm run test:demo); refuses any other database.
const enabled = process.env.DEMO_DB_TESTS === "1";
const RUN = `t${Date.now().toString(36)}`;
const TOKEN = `acme${RUN}`;
const NAME = `Acme ${RUN}`;
const DAY = 86_400_000;

type GhJob = { id: number; title: string; location: { name: string }; absolute_url: string; first_published?: string };
const gh = (id: number, title: string, place: string, daysAgo?: number): GhJob => ({
  id,
  title,
  location: { name: place },
  absolute_url: `https://job-boards.greenhouse.io/${TOKEN}/jobs/${id}`,
  ...(daysAgo === undefined ? {} : { first_published: new Date(Date.now() - daysAgo * DAY).toISOString() }),
});

describe.skipIf(!enabled)("tracking and publishing remote jobs in the demo database", () => {
  let listed: GhJob[] = [];
  let companyId = "";
  let check: () => Promise<Record<string, unknown>>;
  let fakeNet: import("../http").Deps;
  let models: { Job: typeof import("@/models/Job").Job; TrackedJob: typeof import("@/models/TrackedJob").TrackedJob };
  let publishingWas = true;
  const descriptions: Record<number, string> = {
    1: "&lt;p&gt;This role is fully remote within the US. Hours: 9am-5pm ET.&lt;/p&gt;&lt;p&gt;The base salary range is $140,000 - $170,000.&lt;/p&gt;",
    2: "&lt;p&gt;Remote across the US.&lt;/p&gt;",
    3: "&lt;p&gt;Remote, open to candidates in Canada.&lt;/p&gt;",
    5: "&lt;p&gt;We build things together.&lt;/p&gt;",
    6: "&lt;p&gt;Remote in Canada.&lt;/p&gt;",
    8: "&lt;p&gt;Remote in the US.&lt;/p&gt;",
    10: "&lt;p&gt;Remote in the US.&lt;/p&gt;",
    11: "&lt;p&gt;Remote in the US.&lt;/p&gt;",
    12: "&lt;p&gt;Remote in the US.&lt;/p&gt;",
  };
  // Description reads the board refuses ("slow down").
  const busy = new Set<number>();

  beforeAll(async () => {
    const db = new URL(process.env.MONGODB_URI!).pathname.replace(/^\//, "");
    if (!db.endsWith("_demo")) throw new Error(`Refusing to run against "${db}": only a *_demo database.`);
    const { MonitoredCompany } = await import("@/models/MonitoredCompany");
    const { checkCompany } = await import("../check");
    const jobs = await import("../jobs");
    publishingWas = (await jobs.getPublishing()).enabled;
    await jobs.setPublishing(true);
    models = { Job: (await import("@/models/Job")).Job, TrackedJob: (await import("@/models/TrackedJob")).TrackedJob };
    const c = await MonitoredCompany.create({ name: NAME, careerPageUrl: `https://boards.greenhouse.io/${TOKEN}`, careerPageType: "greenhouse", atsToken: TOKEN });
    companyId = String(c._id);
    const { deps } = fakeDeps({
      [`https://boards-api.greenhouse.io/v1/boards/${TOKEN}/jobs`]: () => json({ jobs: listed }),
      ...Object.fromEntries(Object.entries(descriptions).map(([id, html]) => [`https://boards-api.greenhouse.io/v1/boards/${TOKEN}/jobs/${id}`, () => (busy.has(Number(id)) ? new Response("slow down", { status: 429 }) : json({ content: html }))])),
    });
    fakeNet = deps;
    check = async () => {
      const r = await checkCompany(companyId, { trigger: "manual", logos: false }, deps);
      if (!("result" in r)) throw new Error(r.error);
      return r.result as unknown as Record<string, unknown>;
    };
  });

  beforeEach(() => {
    clearRobotsCache();
    resetHostSpacing();
  });

  afterAll(async () => {
    const { MonitoredCompany } = await import("@/models/MonitoredCompany");
    const { ScrapeLog } = await import("@/models/ScrapeLog");
    const { setPublishing } = await import("../jobs");
    await setPublishing(publishingWas);
    await models.Job.deleteMany({ company: companyId });
    await models.TrackedJob.deleteMany({ company: companyId });
    await ScrapeLog.deleteMany({ company: companyId });
    await MonitoredCompany.deleteMany({ _id: companyId });
    await mongoose.disconnect();
  });

  const tracked = (id: number) => models.TrackedJob.findOne({ company: companyId, externalId: String(id) }).lean() as Promise<Record<string, unknown> | null>;
  const page = async (id: number) => {
    const t = await tracked(id);
    return t?.jobSlug ? ((await models.Job.findOne({ slug: t.jobSlug }).lean()) as Record<string, unknown> | null) : null;
  };

  it("tracks only jobs that may be remote here, and publishes those the description confirms", async () => {
    listed = [
      gh(1, "Backend Engineer", "Remote - US", 2),
      gh(2, "Old Role", "Remote - US", 120),
      gh(3, "Support Specialist", "Remote"),
      gh(4, "Office Role", "London, UK", 1),
      gh(9, "Designer", "New York, NY", 1),
    ];
    const r = await check();
    expect(r).toMatchObject({ jobsFound: 5, jobsInRegion: 3, newJobs: 3, published: 2 });
    expect(await page(1)).toMatchObject({
      title: "Backend Engineer",
      companyName: NAME,
      countries: ["US"],
      timeZones: ["ET"],
      salaryMin: 140000,
      salaryMax: 170000,
      salaryUnit: "YEAR",
      roles: expect.arrayContaining(["software-engineer", "backend-developer"]),
      level: "mid",
      locationLabel: "Remote (US)",
    });
    expect(await page(3)).toMatchObject({ countries: ["CA"], timeZones: ["any"] });
    expect(await tracked(2)).toMatchObject({ publication: "none", note: "posted long ago" });
    expect(await tracked(4)).toBeNull();
    expect(await tracked(9)).toBeNull();
  });

  it("skips a bare remote job whose description names no country, and merges the same role posted for Canada", async () => {
    listed = [...listed, gh(5, "Account Manager", "Remote"), gh(6, "Backend Engineer", "Remote - Canada", 0)];
    const r = await check();
    expect(r).toMatchObject({ newJobs: 2, published: 0, duplicates: 1 });
    expect(await tracked(5)).toMatchObject({ publication: "skipped", note: "remote, country not stated" });
    expect(await tracked(6)).toMatchObject({ publication: "duplicate", note: "same role", jobSlug: (await tracked(1))!.jobSlug });
    expect((await page(1))?.countries).toEqual(["US", "CA"]);
  });

  it("closes a page after two reads without it, keeping it while another posting of the role is open", async () => {
    listed = listed.filter((j) => j.id !== 1);
    expect(await check()).toMatchObject({ closedJobs: 0 });
    expect(await tracked(1)).toMatchObject({ missedChecks: 1 });
    expect(await check()).toMatchObject({ closedJobs: 1 });
    expect((await tracked(1))?.closedAt).toBeInstanceOf(Date);
    expect((await page(1))?.closedAt).toBeUndefined();

    listed = listed.filter((j) => j.id !== 6);
    await check();
    expect(await check()).toMatchObject({ closedJobs: 1 });
    expect((await page(1))?.closedAt).toBeInstanceOf(Date);
  });

  it("reopens a job that comes back", async () => {
    listed = [...listed, gh(1, "Backend Engineer", "Remote - US", 2)];
    expect(await check()).toMatchObject({ newJobs: 0 });
    expect((await tracked(1))?.closedAt).toBeUndefined();
    expect((await page(1))?.closedAt).toBeUndefined();
  });

  it("closes nothing when a board suddenly comes back empty", async () => {
    listed = [...listed, gh(10, "Recruiter", "Remote - US", 1), gh(11, "Sales Lead", "Remote - US", 1)];
    await check();
    const before = listed;
    listed = [];
    expect(await check()).toMatchObject({ suspicious: true, closedJobs: 0 });
    expect(await models.TrackedJob.countDocuments({ company: companyId, closedAt: null, missedChecks: { $gt: 0 } })).toBe(0);
    listed = before;
  });

  it("holds new jobs in the queue while publishing is off", async () => {
    const { setPublishing, publishQueued } = await import("../jobs");
    await setPublishing(false);
    listed = [...listed, gh(8, "Data Analyst", "US Remote", 0)];
    expect(await check()).toMatchObject({ newJobs: 1, published: 0 });
    expect(await tracked(8)).toMatchObject({ publication: "queued" });
    await setPublishing(true);
    const late = await publishQueued({ company: new mongoose.Types.ObjectId(companyId), limit: 10, logos: false, deadline: Date.now() - 1 });
    expect(late.published).toBe(0);
    expect(await check()).toMatchObject({ published: 1 });
    expect(await page(8)).toMatchObject({ roles: ["data-analyst"], countries: ["US"] });
  });

  it("keeps a job queued, unpublished, while its description can't be read", async () => {
    busy.add(12);
    listed = [...listed, gh(12, "Product Manager", "Remote - US", 0)];
    expect(await check()).toMatchObject({ newJobs: 1, published: 0 });
    expect(await tracked(12)).toMatchObject({ publication: "queued" });
    expect(await page(12)).toBeNull();
    busy.delete(12);
    expect(await check()).toMatchObject({ published: 1 });
    expect((await page(12))?.description).toContain("Remote in the US");
  });

  it("fills in a published job's missing description, asking again at most once a day", async () => {
    const { fillDescriptions } = await import("../jobs");
    const company = new mongoose.Types.ObjectId(companyId);
    const slug = (await tracked(12))!.jobSlug as string;
    await models.Job.updateOne({ slug }, { $set: { description: "" }, $unset: { descriptionTriedAt: "" } });
    busy.add(12);
    expect(await fillDescriptions({ limit: 10, deps: fakeNet, company })).toMatchObject({ filled: 0 });
    busy.delete(12);
    expect(await fillDescriptions({ limit: 10, deps: fakeNet, company })).toMatchObject({ filled: 0 });
    expect((await page(12))?.description).toBe("");
    await models.Job.updateOne({ slug }, { $set: { descriptionTriedAt: new Date(Date.now() - 2 * DAY) } });
    expect(await fillDescriptions({ limit: 10, deps: fakeNet, company })).toMatchObject({ filled: 1, closed: [] });
    expect((await page(12))?.description).toContain("Remote in the US");
  });
});
