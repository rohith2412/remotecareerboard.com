import type { Filters } from "./landings";
import { TIME_ZONES, type TimeZone } from "./remote";
import { LEVELS, ROLE_BY_SLUG } from "./roles";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

// The search page's filters from its address; anything unknown is ignored.
export function parseFilters(sp: Params): { filters: Filters; page: number; params: Record<string, string> } {
  const f: Filters = {};
  const params: Record<string, string> = {};
  const q = one(sp.q).trim().slice(0, 80);
  if (q) f.q = params.q = q;
  const country = one(sp.country);
  if (country === "US" || country === "CA" || country === "both") f.country = params.country = country;
  const tz = one(sp.tz);
  if ((TIME_ZONES as readonly string[]).includes(tz)) f.tz = params.tz = tz as TimeZone;
  const role = one(sp.role);
  if (ROLE_BY_SLUG.has(role)) f.role = params.role = role;
  const level = one(sp.level);
  if (LEVELS.some((l) => l.slug === level)) f.level = params.level = level;
  const salary = Number(one(sp.salary));
  if (Number.isFinite(salary) && salary >= 10_000 && salary <= 1_000_000) {
    f.salary = salary;
    params.salary = String(salary);
  }
  const posted = Number(one(sp.posted));
  if ([1, 7, 14, 30].includes(posted)) {
    f.posted = posted;
    params.posted = String(posted);
  }
  const page = Math.min(1000, Math.max(1, Math.floor(Number(one(sp.page)) || 1)));
  return { filters: f, page, params };
}
