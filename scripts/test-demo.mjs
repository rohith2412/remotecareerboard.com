// Runs every test, including the ones that read and write the database, against the demo database.
import { spawn } from "node:child_process";
import { demoEnv, root } from "./env.mjs";

const env = { ...demoEnv(), DEMO_DB_TESTS: "1" };
// One file at a time: the database tests share one database and count what's in it.
spawn("npx", ["vitest", "run", "--no-file-parallelism", "--hook-timeout=30000", "--test-timeout=30000", ...process.argv.slice(2)], { cwd: root, env, stdio: "inherit" }).on("exit", (c) => process.exit(c ?? 0));
