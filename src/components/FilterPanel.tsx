import Link from "next/link";
import type { Filters } from "@/lib/landings";
import { TIME_ZONES } from "@/lib/remote";
import { LEVELS, ROLES } from "@/lib/roles";
import { PendingMark } from "./PendingMark";
import { SearchIcon } from "./ui";

// The search page's filters as chips. Each chip is a plain link to the same search with that one choice
// switched on or off, so filtering needs no JavaScript and every result has its own address.

const POPULAR_ROLES = ["software-engineer", "data-scientist", "machine-learning-engineer", "product-manager", "designer", "devops-engineer", "sales", "marketing", "customer-success", "finance", "healthcare", "operations"];
const COUNTRIES = [
  { v: "", label: "Any" },
  { v: "US", label: "USA" },
  { v: "CA", label: "Canada" },
  { v: "both", label: "Both" },
];
const POSTED = [
  { v: 1, label: "24 hours" },
  { v: 7, label: "7 days" },
  { v: 14, label: "14 days" },
  { v: 30, label: "30 days" },
];
const SALARIES = [50_000, 75_000, 100_000, 150_000, 200_000];

type Params = Record<string, string>;

function hrefWith(params: Params, key: string, value: string) {
  const sp = new URLSearchParams(params);
  sp.delete("page");
  if (value && params[key] !== value) sp.set(key, value);
  else sp.delete(key);
  const qs = sp.toString();
  return qs ? `/jobs?${qs}` : "/jobs";
}

function Chip({ params, k, v, children, block = false }: { params: Params; k: string; v: string; children: React.ReactNode; block?: boolean }) {
  const on = (params[k] ?? "") === v;
  return (
    <Link
      href={hrefWith(params, k, v)}
      rel="nofollow"
      scroll={false}
      prefetch={false}
      aria-pressed={on}
      className={`inline-flex items-center justify-center rounded-lg border px-3 py-1.5 text-[13px] font-medium transition ${block ? "w-full" : ""} ${
        on ? "border-slate-900 bg-slate-900 text-white shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-900"
      }`}
    >
      {children}
      <PendingMark />
    </Link>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-100 px-5 py-5">
      <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">{title}</h3>
      {children}
    </section>
  );
}

export function FilterPanel({ filters, params, total }: { filters: Filters; params: Params; total: number }) {
  const active = Object.keys(params).filter((k) => k !== "q").length;
  const popular = POPULAR_ROLES.map((s) => ROLES.find((r) => r.slug === s)!).filter(Boolean);
  const more = ROLES.filter((r) => !POPULAR_ROLES.includes(r.slug));
  const moreOpen = Boolean(filters.role && !POPULAR_ROLES.includes(filters.role));
  const kept = Object.entries(params).filter(([k]) => k !== "q" && k !== "page");

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-start justify-between px-5 pb-4 pt-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Filters</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            <span className="font-semibold tabular-nums text-slate-900">{total.toLocaleString("en-US")}</span> {total === 1 ? "job matches" : "jobs match"}
          </p>
        </div>
        {(active > 0 || params.q) && (
          <Link href="/jobs" scroll={false} prefetch={false} className="rounded-lg px-2 py-1 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            Clear all
            <PendingMark />
          </Link>
        )}
      </div>

      <Section title="Search">
        <form action="/jobs" method="get">
          {kept.map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 focus-within:border-slate-900">
            <SearchIcon className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="sr-only">Keywords</span>
            <input name="q" defaultValue={filters.q ?? ""} placeholder="Title, skill or company" className="w-full bg-transparent py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none" />
          </label>
        </form>
      </Section>

      <Section title="Category">
        <div className="flex flex-wrap gap-2">
          {popular.map((r) => (
            <Chip key={r.slug} params={params} k="role" v={r.slug}>
              {r.label}
            </Chip>
          ))}
        </div>
        <details className="group mt-3" open={moreOpen}>
          <summary className="cursor-pointer list-none text-sm font-medium text-slate-500 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">+ {more.length} more categories</span>
            <span className="hidden group-open:inline">− Fewer categories</span>
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {more.map((r) => (
              <Chip key={r.slug} params={params} k="role" v={r.slug}>
                {r.label}
              </Chip>
            ))}
          </div>
        </details>
      </Section>

      <Section title="Open to people in">
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
          {COUNTRIES.map((c) => {
            const on = (params.country ?? "") === c.v;
            return (
              <Link key={c.label} href={hrefWith(params, "country", c.v)} rel="nofollow" scroll={false} prefetch={false} aria-pressed={on} className={`rounded-lg py-1.5 text-center text-[13px] font-medium transition ${on ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"}`}>
                {c.label}
                <PendingMark />
              </Link>
            );
          })}
        </div>
      </Section>

      <Section title="Posted">
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <Chip params={params} k="posted" v="" block>
              Any time
            </Chip>
          </div>
          {POSTED.map((p) => (
            <Chip key={p.v} params={params} k="posted" v={String(p.v)} block>
              {p.label}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Level">
        <div className="flex flex-wrap gap-2">
          {LEVELS.map((l) => (
            <Chip key={l.slug} params={params} k="level" v={l.slug}>
              {l.label}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Time zone">
        <div className="flex flex-wrap gap-2">
          {TIME_ZONES.map((z) => (
            <Chip key={z} params={params} k="tz" v={z}>
              {z}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Minimum salary">
        <div className="flex flex-wrap gap-2">
          {SALARIES.map((s) => (
            <Chip key={s} params={params} k="salary" v={String(s)}>
              ${s / 1000}k+
            </Chip>
          ))}
        </div>
      </Section>
    </div>
  );
}
