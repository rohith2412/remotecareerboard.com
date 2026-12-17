import { TZ_NAMES, type Filters as F } from "@/lib/landings";
import { TIME_ZONES } from "@/lib/remote";
import { LEVELS, ROLES } from "@/lib/roles";
import { SearchIcon } from "./ui";

const SALARIES = [50_000, 75_000, 100_000, 125_000, 150_000, 200_000];
const POSTED = [
  { v: 1, label: "Last 24 hours" },
  { v: 7, label: "Last 7 days" },
  { v: 30, label: "Last 30 days" },
];

const select = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";
const label = "block text-xs font-semibold uppercase tracking-wide text-slate-500";

// The search filters as a plain form: works without JavaScript, and every result is a shareable address.
// The keyword box sits on top of the results; the rest are the sidebar.
export function Filters({ value, action = "/jobs" }: { value: F; action?: string }) {
  return (
    <form id="filters" action={action} method="get" className="space-y-5">
      <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <label className="flex flex-1 items-center gap-3 px-3">
          <SearchIcon className="h-5 w-5 shrink-0 text-slate-400" />
          <span className="sr-only">Keywords</span>
          <input name="q" defaultValue={value.q ?? ""} placeholder="Job title, skill or company" className="w-full py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none" />
        </label>
        <button className="rounded-xl bg-brand-600 px-6 py-2.5 font-semibold text-white transition hover:bg-brand-700">Search</button>
      </div>
    </form>
  );
}

export function FilterSidebar({ value, action = "/jobs" }: { value: F; action?: string }) {
  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">Filters</h2>
        <a href={action} className="text-sm font-medium text-brand-700 hover:text-brand-800">Clear all</a>
      </div>
      <label className={label}>
        Country
        <select form="filters" name="country" defaultValue={value.country ?? ""} className={select}>
          <option value="">US or Canada</option>
          <option value="US">Open to the US</option>
          <option value="CA">Open to Canada</option>
          <option value="both">Open to both</option>
        </select>
      </label>
      <label className={label}>
        Time zone
        <select form="filters" name="tz" defaultValue={value.tz ?? ""} className={select}>
          <option value="">Any time zone</option>
          {TIME_ZONES.map((z) => (
            <option key={z} value={z}>
              {TZ_NAMES[z]} ({z})
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        Category
        <select form="filters" name="role" defaultValue={value.role ?? ""} className={select}>
          <option value="">All categories</option>
          {ROLES.map((r) => (
            <option key={r.slug} value={r.slug}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        Experience
        <select form="filters" name="level" defaultValue={value.level ?? ""} className={select}>
          <option value="">All levels</option>
          {LEVELS.map((l) => (
            <option key={l.slug} value={l.slug}>
              {l.label}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        Minimum salary
        <select form="filters" name="salary" defaultValue={value.salary ? String(value.salary) : ""} className={select}>
          <option value="">Any</option>
          {SALARIES.map((s) => (
            <option key={s} value={s}>
              ${s / 1000}k+ / year
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        Date posted
        <select form="filters" name="posted" defaultValue={value.posted ? String(value.posted) : ""} className={select}>
          <option value="">Any time</option>
          {POSTED.map((p) => (
            <option key={p.v} value={p.v}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <button form="filters" className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700">
        Apply filters
      </button>
    </div>
  );
}
