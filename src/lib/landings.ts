// The list pages people search for: "remote <role> jobs", "remote jobs Canada", "remote jobs in Eastern time", and
// role × country. Each is a fixed filter over the open jobs; lib/data.ts counts and lists them.
import type { Country, TimeZone } from "./remote";
import { ROLE_BY_SLUG, ROLES } from "./roles";

export type Filters = {
  q?: string;
  // "US" or "CA": open to that country; "both": open to both.
  country?: Country | "both";
  // A time zone the job works in. Strict: only jobs that name it (the time zone pages); otherwise jobs open to any
  // time zone count too (the search filter).
  tz?: TimeZone;
  tzStrict?: boolean;
  role?: string;
  level?: string;
  // Yearly minimum pay, in dollars.
  salary?: number;
  // Posted within this many days.
  posted?: number;
  company?: string;
};

export type Landing = { path: string; kind: "role" | "country" | "tz" | "role-country"; h1: string; title: string; description: string; intro: string; filter: Filters };

export const COUNTRY_PAGES: Record<string, { country: Country; name: string; people: string }> = {
  usa: { country: "US", name: "the US", people: "people living in the United States" },
  canada: { country: "CA", name: "Canada", people: "people living in Canada" },
};

export const TZ_PAGES: Record<string, { tz: TimeZone; name: string; cities: string }> = {
  "eastern-time": { tz: "ET", name: "Eastern Time", cities: "New York, Toronto, Atlanta and Miami" },
  "central-time": { tz: "CT", name: "Central Time", cities: "Chicago, Dallas, Winnipeg and Houston" },
  "mountain-time": { tz: "MT", name: "Mountain Time", cities: "Denver, Calgary, Phoenix and Salt Lake City" },
  "pacific-time": { tz: "PT", name: "Pacific Time", cities: "Seattle, San Francisco, Los Angeles and Vancouver" },
  "atlantic-time": { tz: "AT", name: "Atlantic Time", cities: "Halifax and Moncton" },
};

export const TZ_NAMES: Record<TimeZone, string> = { ET: "Eastern", CT: "Central", MT: "Mountain", PT: "Pacific", AT: "Atlantic" };

export function landingFor(slug: string, country?: string): Landing | null {
  if (country) {
    const role = ROLE_BY_SLUG.get(slug);
    const c = COUNTRY_PAGES[country];
    if (!role || !c) return null;
    return {
      path: `/remote/${slug}/${country}`,
      kind: "role-country",
      h1: `Remote ${role.plural} Jobs in ${c.country === "CA" ? "Canada" : "the US"}`,
      title: `Remote ${role.plural} Jobs in ${c.country === "CA" ? "Canada" : "the USA"}`,
      description: `Remote ${role.label.toLowerCase()} jobs open to ${c.people}, straight from company career pages. See pay, time zones and where you can live, then apply on the company's site.`,
      intro: `Every job here is remote and open to ${c.people}. Each one is checked against the company's own job board every few hours, so closed roles disappear on their own.`,
      filter: { role: slug, country: c.country },
    };
  }
  const role = ROLE_BY_SLUG.get(slug);
  if (role) {
    return {
      path: `/remote/${slug}`,
      kind: "role",
      h1: `Remote ${role.plural} Jobs`,
      title: `Remote ${role.plural} Jobs (US & Canada)`,
      description: `Remote ${role.label.toLowerCase()} jobs open to people in the US and Canada, from company career pages. Filter by country, time zone, level and salary.`,
      intro: `Remote ${role.label.toLowerCase()} roles you can do from the US or Canada. We read companies' own job boards, keep only remote roles open here, and note any time zone or state the company asks for.`,
      filter: { role: slug },
    };
  }
  const c = COUNTRY_PAGES[slug];
  if (c) {
    return {
      path: `/remote/${slug}`,
      kind: "country",
      h1: c.country === "CA" ? "Remote Jobs in Canada" : "Remote Jobs in the USA",
      title: c.country === "CA" ? "Remote Jobs in Canada: Work From Home Anywhere in Canada" : "Remote Jobs in the USA: Work From Home Anywhere in the US",
      description: `Remote jobs open to ${c.people}, from company career pages and updated hourly. See which provinces or states each job allows, its time zone and pay.`,
      intro: `Remote jobs that hire ${c.people}. Some are open anywhere in ${c.name}; others name the ${c.country === "CA" ? "provinces" : "states"} they can hire in, which each job shows.`,
      filter: { country: c.country },
    };
  }
  const t = TZ_PAGES[slug];
  if (t) {
    return {
      path: `/remote/${slug}`,
      kind: "tz",
      h1: `Remote Jobs in ${t.name}`,
      title: `Remote Jobs in ${t.name} (${t.tz}) – US & Canada`,
      description: `Remote jobs that ask for ${t.name} working hours (${t.tz}), open to people in the US and Canada. Ideal if you live around ${t.cities}.`,
      intro: `These remote roles ask for ${t.name} hours or overlap (${t.tz}), so they suit people around ${t.cities}. Jobs open to any time zone are on the main search.`,
      filter: { tz: t.tz, tzStrict: true },
    };
  }
  return null;
}

// Every list page there could be, for the sitemap (each is listed only when it has enough jobs).
export function allLandings(): Landing[] {
  const out: Landing[] = [];
  for (const slug of [...Object.keys(COUNTRY_PAGES), ...Object.keys(TZ_PAGES), ...ROLES.map((r) => r.slug)]) out.push(landingFor(slug)!);
  for (const r of ROLES) for (const c of Object.keys(COUNTRY_PAGES)) out.push(landingFor(r.slug, c)!);
  return out;
}
