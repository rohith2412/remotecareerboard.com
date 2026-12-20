import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Job } from "@/models/Job";
import { JobRun, type IJobRun } from "@/models/JobRun";

export type JobRunRecord = Omit<IJobRun, "startedAt"> & { id: string; startedAt: string };

const MAX_LISTED = 300;

// Saves a record of a run. The jobs it published are read back from the database: every job added since the run
// began (a job is added when it's published).
export async function recordRun(run: Omit<IJobRun, "posted" | "postedCount" | "durationMs">): Promise<void> {
  await connectDB();
  const since = mongoose.Types.ObjectId.createFromTime(Math.floor(run.startedAt.getTime() / 1000));
  const query = { _id: { $gte: since } };
  const [postedCount, posted] = await Promise.all([
    Job.countDocuments(query),
    Job.find(query).sort({ _id: -1 }).limit(MAX_LISTED).select("slug title companyName -_id").lean() as unknown as Promise<{ slug: string; title: string; companyName: string }[]>,
  ]);
  await JobRun.create({
    ...run,
    durationMs: Date.now() - run.startedAt.getTime(),
    posted: posted.map((j) => ({ slug: j.slug, title: j.title, company: j.companyName })),
    postedCount,
    problems: run.problems.slice(0, 30).map((p) => p.slice(0, 300)),
  });
}

// The newest runs, for the admin page.
export async function recentRuns(limit = 30): Promise<JobRunRecord[]> {
  await connectDB();
  const rows = (await JobRun.find({}).sort({ startedAt: -1 }).limit(limit).lean()) as unknown as (IJobRun & { _id: unknown })[];
  return rows.map(({ _id, startedAt, ...r }) => ({ ...r, id: String(_id), startedAt: new Date(startedAt).toISOString() }));
}

// The runs and the time they were read, for the admin page (which shows "last run N min ago").
export async function runsForAdmin(limit = 30): Promise<{ runs: JobRunRecord[]; now: number }> {
  const runs = await recentRuns(limit);
  return { runs, now: Date.now() };
}
