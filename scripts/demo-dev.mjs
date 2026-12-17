// `next dev` against the demo database, on port 3001 (or the port given).
import { spawn } from "node:child_process";
import { demoEnv, root } from "./env.mjs";

spawn("npx", ["next", "dev", "-p", process.argv[2] ?? "3001"], { cwd: root, env: demoEnv(), stdio: "inherit" }).on("exit", (c) => process.exit(c ?? 0));
