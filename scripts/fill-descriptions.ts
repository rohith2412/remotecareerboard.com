// Reads the descriptions of open jobs that were published without one (their board refused the read at the time),
// politely, one board at a time. A job whose description shows it isn't remote here after all is closed.
//   npx tsx --env-file=.env.local scripts/fill-descriptions.ts [--dry] [--pause=SECONDS]
// Boards throttle quick reads (Workable answers "slow down"), so it waits between reads and backs off when refused.
import mongoose from "mongoose";
import { connectDB } from "../src/lib/mongodb";
import { annualMin, classifyRemote, salaryFromDescription } from "../src/lib/remote";
import { Job } from "../src/models/Job";
import { TrackedJob } from "../src/models/TrackedJob";
import { MonitoredCompany } from "../src/models/MonitoredCompany";
import { READERS } from "../src/lib/career-pages/extract/ats";
import { makeIo } from "../src/lib/career-pages/extract/io";
import { defaultDeps } from "../src/lib/career-pages/http";

type Row = { _id: unknown; slug: string; tracked: unknown; company: unknown; title: string; locations: string[]; applyUrl: string; salaryMin?: number; countries: string[] };

async function main() {
  const dry = process.argv.includes("--dry");
  const pause = Number(process.argv.find((a) => a.startsWith("--pause="))?.split("=")[1] ?? 6) * 1000;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await connectDB();
  const jobs = (await Job.find({ closedAt: null, $or: [{ description: "" }, { description: null }] })
    .select("slug tracked company title locations applyUrl salaryMin countries")
    .lean()) as unknown as Row[];
  const byCompany = new Map<string, Row[]>();
  for (const j of jobs) byCompany.set(String(j.company), [...(byCompany.get(String(j.company)) ?? []), j]);
  console.log(`${jobs.length} open jobs without a description, at ${byCompany.size} companies${dry ? " (dry run)" : ""}`);

  const done = { filled: 0, closed: 0, refused: 0, empty: 0 };
  for (const [companyId, rows] of byCompany) {
    const company = (await MonitoredCompany.findById(companyId).select("name careerPageType atsToken").lean()) as { name: string; careerPageType: string; atsToken?: string } | null;
    const reader = company && READERS[company.careerPageType as keyof typeof READERS];
    if (!company?.atsToken || !reader?.describe) {
      console.log(`  ${company?.name ?? companyId}: no way to read descriptions, ${rows.length} left`);
      continue;
    }
    const io = makeIo(defaultDeps);
    let refused = 0;
    for (const row of rows) {
      const t = (await TrackedJob.findById(row.tracked).select("externalId remote department employmentType").lean()) as { externalId: string; remote: boolean; department: string; employmentType: string } | null;
      if (!t) continue;
      const job = { externalId: t.externalId, title: row.title, url: row.applyUrl, locations: row.locations, remote: t.remote, department: t.department, employmentType: t.employmentType, postedAt: null, description: "", salary: "" };
      await wait(pause);
      let more = await reader.describe(job, company.atsToken, io).catch(() => null);
      if (!more) {
        // Refused: back off for a minute and ask once more.
        await wait(60_000);
        more = await reader.describe(job, company.atsToken, io).catch(() => null);
      }
      if (!more) {
        done.refused++;
        // A board that keeps refusing is left for another day.
        if (++refused >= 3) break;
        continue;
      }
      refused = 0;
      const description = (more.description ?? "").slice(0, 20_000);
      if (!description.trim()) {
        done.empty++;
        continue;
      }
      const verdict = classifyRemote({ title: row.title, locations: more.locations ?? row.locations, remote: t.remote, description, salary: "" });
      if (verdict.status === "reject") {
        done.closed++;
        console.log(`  close ${row.slug}: ${verdict.reason}`);
        if (!dry) {
          await Job.updateOne({ _id: row._id }, { $set: { closedAt: new Date(), description } });
          await TrackedJob.updateOne({ _id: row.tracked }, { $set: { publication: "skipped", note: verdict.reason } });
        }
        continue;
      }
      const currency = row.countries.length === 1 && row.countries[0] === "CA" ? "CAD" : "USD";
      const salary = row.salaryMin == null ? salaryFromDescription(description, currency) : null;
      done.filled++;
      if (!dry)
        await Job.updateOne(
          { _id: row._id },
          { $set: { description, ...(salary ? { salaryMin: salary.min, salaryMax: salary.max, salaryCurrency: salary.currency, salaryUnit: salary.unit, salaryAnnualMin: annualMin(salary) } : {}) } }
        );
    }
    console.log(`  ${company.name}: done (${JSON.stringify(done)})`);
  }
  console.log("finished", JSON.stringify(done));
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
