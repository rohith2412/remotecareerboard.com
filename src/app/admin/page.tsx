import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/admin-auth";
import { engineStats } from "@/lib/career-pages/stats";
import { firewallSummary } from "@/lib/firewall-store";
import { loadRules } from "@/lib/firewall-store";
import { runsForAdmin } from "@/lib/career-pages/runs";
import RecentRuns from "./RecentRuns";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ msg?: string }> };

const box = "rounded-xl border border-slate-200 bg-white p-4";
const btn = "rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700";
const input = "rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm";

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-xl font-semibold text-slate-900">{value}</div>
    </div>
  );
}

// Run stats, job counts, companies that need attention, and the switches. Behind ADMIN_PASSWORD (src/proxy.ts).
export default async function AdminPage({ searchParams }: Props) {
  await connection();
  const { msg } = await searchParams;
  const [s, fw, rules, { runs, now }] = await Promise.all([engineStats(), firewallSummary(1), loadRules(), runsForAdmin()]);
  const email = readSession((await cookies()).get(SESSION_COOKIE)?.value)?.email;
  const n = (v: number) => v.toLocaleString("en-US");
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Admin</h1>
        {email && (
          <form action="/api/auth/signout" method="post" className="text-sm text-slate-600">
            {email} · <button className="text-brand-700 hover:underline">Sign out</button>
          </form>
        )}
      </div>
      {msg && <p className="rounded-lg bg-brand-50 px-4 py-2 text-brand-900">{msg}</p>}

      <section className={`${box} grid grid-cols-2 gap-4 sm:grid-cols-4`}>
        <Stat label="Live jobs" value={n(s.jobs.live)} />
        <Stat label="Published 7 days" value={n(s.jobs.published7d)} />
        <Stat label="Queued" value={n(s.jobs.queued)} />
        <Stat label="Tracked postings" value={n(s.jobs.tracked)} />
        <Stat label="Companies active" value={`${n(s.companies.active)} / ${n(s.companies.total)}`} />
        <Stat label="Due now" value={n(s.companies.due)} />
        <Stat label="Failed" value={n(s.companies.failed)} />
        <Stat label="Unsupported pages" value={n(s.companies.unsupported)} />
      </section>

      <RecentRuns runs={runs} now={now} />

      <section className={box}>
        <h2 className="mb-2 font-semibold">Last 24 hours</h2>
        <p className="text-sm text-slate-700">
          {n(s.last24h.checks)} checks ({n(s.last24h.succeeded)} ok, avg {Math.round(s.last24h.avgMs / 100) / 10}s) · {n(s.last24h.jobsFound)} jobs read · {n(s.last24h.newJobs)} new tracked · {n(s.last24h.published)} published · {n(s.last24h.closedJobs)} closed · {n(s.last24h.duplicates)} same role
        </p>
        <p className="mt-1 text-sm text-slate-500">Outcomes: {Object.entries(s.last24h.outcomes).map(([k, v]) => `${k} ${v}`).join(", ") || "none yet"}</p>
        {s.jobs.skipped24h.length > 0 && <p className="mt-1 text-sm text-slate-500">Not published (failed the remote check): {s.jobs.skipped24h.map((r) => `${r.reason} ${r.count}`).join(", ")}</p>}
      </section>

      <section className={box}>
        <h2 className="mb-2 font-semibold">Finding new companies</h2>
        <p className="text-sm text-slate-700">
          {s.discovery.enabled ? "On" : "Off"} · {n(s.discovery.boardsFound)} boards and companies found · {n(s.discovery.waiting)} waiting to be read · {n(s.discovery.companiesFound)} added ({n(s.discovery.added24h)} today) · {n(s.discovery.tooFew)} with no remote US/Canada jobs · {n(s.discovery.unreadable)} unreadable
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <form action="/api/admin/run" method="post">
            <button className={btn}>Run now</button>
          </form>
          <form action="/api/admin/settings" method="post">
            <input type="hidden" name="what" value="discovery" />
            <input type="hidden" name="on" value={s.discovery.enabled ? "0" : "1"} />
            <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">{s.discovery.enabled ? "Stop finding companies" : "Start finding companies"}</button>
          </form>
          <form action="/api/admin/settings" method="post">
            <input type="hidden" name="what" value="publishing" />
            <input type="hidden" name="on" value={s.publishing.enabled ? "0" : "1"} />
            <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">{s.publishing.enabled ? "Pause publishing" : "Resume publishing"}</button>
          </form>
        </div>
      </section>

      {s.attention.length > 0 && (
        <section className={box}>
          <h2 className="mb-2 font-semibold">Companies needing attention</h2>
          <ul className="space-y-1 text-sm">
            {s.attention.map((c) => (
              <li key={c.id}>
                <strong>{c.name}</strong> · {c.status} · {c.outcome} ×{c.failures} <span className="text-slate-500">{c.error.slice(0, 160)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={`${box} grid gap-6 md:grid-cols-2`}>
        <form action="/api/admin/companies" method="post" className="space-y-2">
          <h2 className="font-semibold">Add a company</h2>
          <input name="name" placeholder="Company name" className={`${input} w-full`} required />
          <input name="careerPageUrl" placeholder="Career page or job board address" className={`${input} w-full`} required />
          <input name="website" placeholder="Website (optional)" className={`${input} w-full`} />
          <button className={btn}>Add</button>
        </form>
        <form action="/api/admin/companies" method="post" className="space-y-2">
          <h2 className="font-semibold">Import a CSV</h2>
          <input type="hidden" name="action" value="import" />
          <textarea name="csv" rows={5} placeholder={"name,career_page_url,website\nAcme,https://jobs.lever.co/acme,https://acme.com"} className={`${input} w-full font-mono`} required />
          <button className={btn}>Import</button>
        </form>
      </section>

      <section className={box}>
        <h2 className="mb-2 font-semibold">Firewall today</h2>
        <p className="text-sm text-slate-700">
          {n(fw.requests)} requests · {n(fw.blocked)} refused from {n(fw.addresses)} addresses · {fw.reasons.map((r) => `${r.reason} ${r.count}`).join(", ") || "nothing refused"}
        </p>
        <p className="mt-1 text-sm text-slate-500">
          Blocked countries: {rules.blockCountries.join(", ") || "none"} · Blocked addresses: {rules.blockAddresses.length} · Always allowed: {rules.allowAddresses.length}
        </p>
        <form action="/api/admin/settings" method="post" className="mt-3 flex flex-wrap gap-2">
          <input type="hidden" name="what" value="firewall" />
          <select name="action" className={input}>
            <option value="block">Block address</option>
            <option value="unblock">Unblock address</option>
            <option value="allow">Always allow address</option>
            <option value="unallow">Stop always allowing</option>
            <option value="blockCountry">Block country</option>
            <option value="unblockCountry">Unblock country</option>
          </select>
          <input name="value" placeholder="1.2.3.4, 1.2.3.0/24 or CN" className={input} required />
          <button className={btn}>Save</button>
        </form>
      </section>
    </div>
  );
}
