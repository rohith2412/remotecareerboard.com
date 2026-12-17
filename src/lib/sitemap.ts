// The sitemap, split into files: one for the site's pages, list pages and companies, and one per 40,000 open jobs.
// /sitemap.xml is the index that names them all. List pages and companies with too few jobs are left out (their
// pages say noindex), and closed jobs leave as soon as they close.
import { countJobs, listCompanies, openJobCount, SITEMAP_CHUNK, sitemapJobs } from "./data";
import { allLandings } from "./landings";
import { MIN_INDEXABLE_JOBS, SITE_URL } from "./site";

type Entry = { url: string; lastModified?: Date; changeFrequency?: string; priority?: number };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function urlset(entries: Entry[]) {
  const body = entries
    .map((e) => `<url><loc>${esc(e.url)}</loc>${e.lastModified ? `<lastmod>${e.lastModified.toISOString()}</lastmod>` : ""}${e.changeFrequency ? `<changefreq>${e.changeFrequency}</changefreq>` : ""}${e.priority !== undefined ? `<priority>${e.priority}</priority>` : ""}</url>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`;
}

export async function sitemapFiles() {
  const jobs = await openJobCount();
  return ["pages.xml", ...Array.from({ length: Math.max(1, Math.ceil(jobs / SITEMAP_CHUNK)) }, (_, i) => `jobs-${i}.xml`)];
}

export async function sitemapIndex() {
  const now = new Date().toISOString();
  const files = await sitemapFiles();
  const body = files.map((f) => `<sitemap><loc>${SITE_URL}/sitemaps/${f}</loc><lastmod>${now}</lastmod></sitemap>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</sitemapindex>`;
}

export async function pageEntries(): Promise<Entry[]> {
  const now = new Date();
  const landings = allLandings();
  const counts = await Promise.all(landings.map((l) => countJobs(l.filter)));
  const companies = await listCompanies(50_000);
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE_URL}/jobs`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/companies`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.2 },
    ...landings.filter((_, i) => counts[i] >= MIN_INDEXABLE_JOBS).map((l) => ({ url: `${SITE_URL}${l.path}`, lastModified: now, changeFrequency: "daily", priority: l.kind === "role-country" ? 0.6 : 0.8 })),
    ...companies.filter((c) => c.jobs >= MIN_INDEXABLE_JOBS).map((c) => ({ url: `${SITE_URL}/companies/${c.slug}`, lastModified: new Date(c.latest), changeFrequency: "daily", priority: 0.5 })),
  ];
}

export async function jobEntries(chunk: number): Promise<Entry[]> {
  return (await sitemapJobs(chunk)).map((j) => ({ url: `${SITE_URL}/jobs/${j.slug}`, lastModified: j.lastModified, changeFrequency: "weekly", priority: 0.7 }));
}
