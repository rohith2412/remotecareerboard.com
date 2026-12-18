// Looks up every monitored company's website icon once and uses it as its logo (on the company and its open jobs).
// New companies get this automatically when their first job is published; this catches up the ones already there.
// Run with the database in MONGODB_URI, e.g. `npx tsx --env-file=.env.local scripts/refresh-logos.ts`. Add --redo to
// look again for every company, including ones already checked.
import mongoose from "mongoose";

async function main() {
  const { connectDB } = await import("../src/lib/mongodb");
  const { MonitoredCompany } = await import("../src/models/MonitoredCompany");
  const { ensureIdentity } = await import("../src/lib/career-pages/identity");
  await connectDB();
  if (process.argv.includes("--redo")) await MonitoredCompany.updateMany({}, { $unset: { iconCheckedAt: 1 } });
  const companies = await MonitoredCompany.find({ iconCheckedAt: { $exists: false } }).lean();
  let updated = 0;
  // A few at a time: each company is a different website, and every fetch already keeps its own per-host spacing.
  for (let i = 0; i < companies.length; i += 4) {
    const batch = companies.slice(i, i + 4);
    const results = await Promise.all(batch.map((c) => ensureIdentity(c).catch(() => ({}) as { logo?: string })));
    results.forEach((r, j) => {
      if (r.logo) updated++;
      console.log(`${batch[j].name}: ${r.logo || "(no icon found, keeps its current logo)"}`);
    });
  }
  console.log(`Done: ${updated} of ${companies.length} companies got a new logo.`);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
