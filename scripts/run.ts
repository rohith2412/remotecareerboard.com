// Seeds data/seed-companies.csv (skipping companies already there) and runs scheduled checks: the same work the
// hourly cron does. Run with the database set in MONGODB_URI: `npm run demo:run` (demo database) or
// `npm run seed` then let the cron take over (live database).
import { readFileSync } from "node:fs";
import mongoose from "mongoose";

async function main() {
  const runs = Number(process.argv[2] ?? 1);
  const { importCompanies } = await import("../src/lib/career-pages/registry");
  const { runDueChecks } = await import("../src/lib/career-pages/scheduler");
  const csv = readFileSync(new URL("../data/seed-companies.csv", import.meta.url), "utf8");
  const seeded = await importCompanies(csv, { dryRun: false });
  console.log(`Seed: ${seeded.added} added, ${seeded.skipped.length} skipped${seeded.error ? ` (${seeded.error})` : ""}`);
  for (let i = 0; i < runs; i++) {
    const r = await runDueChecks({ budgetMs: 150_000, discoverMs: process.env.DISCOVER === "0" ? 0 : 50_000 });
    const { discovered, ...rest } = r as typeof r & { discovered?: unknown };
    console.log(`Run ${i + 1}:`, JSON.stringify(rest), discovered ? `\n  discovery: ${JSON.stringify(discovered)}` : "");
  }
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
