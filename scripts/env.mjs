// Reads .env.local and points MONGODB_URI at the demo database (MONGODB_URI_DEMO), refusing any database whose
// name doesn't end in _demo. Shared by the demo scripts so the live database is never touched.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("..", import.meta.url));

export function demoEnv() {
  const env = { ...process.env };
  for (const line of readFileSync(`${root}/.env.local`, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  if (!env.MONGODB_URI_DEMO) throw new Error("Set MONGODB_URI_DEMO in .env.local (a database whose name ends in _demo).");
  const db = new URL(env.MONGODB_URI_DEMO).pathname.replace(/^\//, "");
  if (!db.endsWith("_demo")) throw new Error(`MONGODB_URI_DEMO names "${db}": only a *_demo database is allowed.`);
  env.MONGODB_URI = env.MONGODB_URI_DEMO;
  return env;
}
