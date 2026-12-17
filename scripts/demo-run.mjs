// The whole pipeline against the demo database: seed the companies, then run scheduled checks.
// node scripts/demo-run.mjs [runs]
import { spawn } from "node:child_process";
import { demoEnv, root } from "./env.mjs";

spawn("npx", ["tsx", "scripts/run.ts", ...process.argv.slice(2)], { cwd: root, env: demoEnv(), stdio: "inherit" }).on("exit", (c) => process.exit(c ?? 0));
