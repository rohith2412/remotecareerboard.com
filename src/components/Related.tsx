import { facetCounts } from "@/lib/data";
import { COUNTRY_PAGES, TZ_PAGES } from "@/lib/landings";
import { ROLES } from "@/lib/roles";
import { MIN_INDEXABLE_JOBS } from "@/lib/site";
import { LinkGrid } from "./LinkGrid";

// Links to the other list pages that have enough jobs to be worth a visit.
export async function Related({ exclude = "" }: { exclude?: string }) {
  const c = await facetCounts();
  const roles = ROLES.map((r) => ({ href: `/remote/${r.slug}`, label: `Remote ${r.label} jobs`, count: c.roles[r.slug] ?? 0 }))
    .filter((l) => l.count >= MIN_INDEXABLE_JOBS && l.href !== exclude)
    .sort((a, b) => b.count - a.count);
  const places = [
    ...Object.entries(COUNTRY_PAGES).map(([slug, p]) => ({ href: `/remote/${slug}`, label: `Remote jobs in ${p.country === "CA" ? "Canada" : "the USA"}`, count: c.countries[p.country] ?? 0 })),
    ...Object.entries(TZ_PAGES).map(([slug, t]) => ({ href: `/remote/${slug}`, label: `Remote jobs in ${t.name}`, count: c.zones[t.tz] ?? 0 })),
  ].filter((l) => l.count >= MIN_INDEXABLE_JOBS && l.href !== exclude);
  return (
    <>
      <LinkGrid title="Browse by role" links={roles} />
      <LinkGrid title="Browse by country and time zone" links={places} />
    </>
  );
}
