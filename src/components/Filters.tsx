import { TZ_NAMES, type Filters as F } from "@/lib/landings";
import { TIME_ZONES } from "@/lib/remote";
import { LEVELS, ROLES } from "@/lib/roles";

const SALARIES = [50_000, 75_000, 100_000, 125_000, 150_000, 200_000];
const POSTED = [
  { v: 1, label: "Last 24 hours" },
  { v: 7, label: "Last 7 days" },
  { v: 30, label: "Last 30 days" },
];

const select = "w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm focus:border-brand-600 focus:outline-none";

// The search filters as a plain form: works without JavaScript, and every result is a shareable address.
export function Filters({ value, action = "/jobs" }: { value: F; action?: string }) {
  return (
    <form action={action} method="get" className="grid gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="sm:col-span-2 lg:col-span-4">
        <span className="sr-only">Keywords</span>
        <input name="q" defaultValue={value.q ?? ""} placeholder="Job title or company (e.g. product designer, Shopify)" className="w-full rounded-lg border border-stone-300 px-3 py-2.5 focus:border-brand-600 focus:outline-none" />
      </label>
      <label className="text-xs font-medium text-stone-600">
        Country
        <select name="country" defaultValue={value.country ?? ""} className={select}>
          <option value="">US or Canada</option>
          <option value="US">Open to the US</option>
          <option value="CA">Open to Canada</option>
          <option value="both">Open to both</option>
        </select>
      </label>
      <label className="text-xs font-medium text-stone-600">
        Time zone
        <select name="tz" defaultValue={value.tz ?? ""} className={select}>
          <option value="">Any time zone</option>
          {TIME_ZONES.map((z) => (
            <option key={z} value={z}>
              Works in {TZ_NAMES[z]} ({z})
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium text-stone-600">
        Role
        <select name="role" defaultValue={value.role ?? ""} className={select}>
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r.slug} value={r.slug}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium text-stone-600">
        Level
        <select name="level" defaultValue={value.level ?? ""} className={select}>
          <option value="">All levels</option>
          {LEVELS.map((l) => (
            <option key={l.slug} value={l.slug}>
              {l.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium text-stone-600">
        Minimum salary
        <select name="salary" defaultValue={value.salary ? String(value.salary) : ""} className={select}>
          <option value="">Any (or not listed)</option>
          {SALARIES.map((s) => (
            <option key={s} value={s}>
              ${s / 1000}k+ a year
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium text-stone-600">
        Posted
        <select name="posted" defaultValue={value.posted ? String(value.posted) : ""} className={select}>
          <option value="">Any time</option>
          {POSTED.map((p) => (
            <option key={p.v} value={p.v}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-2">
        <button type="submit" className="flex-1 rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700">
          Search remote jobs
        </button>
        <a href={action} className="rounded-lg px-3 py-2 text-sm text-stone-600 hover:text-stone-900">
          Clear
        </a>
      </div>
    </form>
  );
}
