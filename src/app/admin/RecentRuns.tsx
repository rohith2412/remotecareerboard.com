import type { JobRunRecord } from "@/lib/career-pages/runs";

const n = (v: number) => v.toLocaleString("en-US");
const plural = (v: number, one: string, many = `${one}s`) => `${n(v)} ${v === 1 ? one : many}`;
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function ago(iso: string, now: number): string {
  const mins = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
}

// The record of job check runs: each one opens to the jobs it published and anything that went wrong. Runs happen
// on the Mac, hourly while it's awake (scripts/local-cron.ts), or from "Run now".
export default function RecentRuns({ runs, now }: { runs: JobRunRecord[]; now: number }) {
  const lastMac = runs.find((r) => r.source === "mac");
  const stale = !lastMac || now - new Date(lastMac.startedAt).getTime() > 3 * 3_600_000;
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="runs-heading">
      <h2 id="runs-heading" className="font-semibold">
        Recent runs
      </h2>
      <p className="mt-0.5 text-sm text-slate-600">
        The Mac checks for jobs every hour while it&apos;s awake.{" "}
        {lastMac ? `Last run ${ago(lastMac.startedAt, now)}, ${plural(lastMac.postedCount, "job")} published.` : "No run recorded yet."}
      </p>
      {stale && (
        <p className="mt-1 text-sm font-medium text-amber-700">
          {lastMac ? `The Mac hasn't run the checks since ${when(lastMac.startedAt)}.` : "The Mac hasn't run the checks yet."} Open it (awake,
          not asleep) and it catches up by itself.
        </p>
      )}
      {runs.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100">
          {runs.map((run) => (
            <li key={run.id}>
              <details className="py-2">
                <summary className="flex cursor-pointer select-none flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
                  <span className="font-medium tabular-nums text-slate-900">{when(run.startedAt)}</span>
                  <span className="rounded-full bg-slate-100 px-1.5 text-xs text-slate-600">{run.source === "mac" ? "Mac" : "Run now"}</span>
                  <span className="text-slate-700">
                    {[
                      `${plural(run.postedCount, "job")} published`,
                      run.closedJobs ? `${n(run.closedJobs)} closed` : "",
                      `${plural(run.checked, "company", "companies")} checked`,
                      run.companiesAdded ? `${n(run.companiesAdded)} new compan${run.companiesAdded === 1 ? "y" : "ies"}` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <span className="tabular-nums text-slate-400">{Math.max(1, Math.round(run.durationMs / 1000))} s</span>
                  {run.problems.length > 0 && <span className="text-amber-700">{plural(run.problems.length, "problem")}</span>}
                </summary>
                {run.posted.length > 0 && (
                  <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto pl-2 text-sm" aria-label="Jobs published in this run">
                    {run.posted.map((j) => (
                      <li key={j.slug} className="truncate">
                        <a href={`/jobs/${j.slug}`} target="_blank" rel="noreferrer" className="text-slate-900 hover:underline">
                          {j.title}
                        </a>
                        <span className="text-slate-500"> · {j.company}</span>
                      </li>
                    ))}
                    {run.postedCount > run.posted.length && <li className="text-slate-500">and {n(run.postedCount - run.posted.length)} more</li>}
                  </ul>
                )}
                {run.problems.length > 0 && (
                  <ul className="mt-2 space-y-0.5 pl-2 text-xs text-amber-800" aria-label="Problems in this run">
                    {run.problems.map((p, i) => (
                      <li key={i} className="break-words">
                        {p}
                      </li>
                    ))}
                  </ul>
                )}
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
