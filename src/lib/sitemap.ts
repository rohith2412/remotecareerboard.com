// The sitemap. While it fits in one response, /sitemap.xml itself lists every page and job (one file, the
// one submitted to Search Console). Past that it becomes an index naming the files: one for the site's pages, list
// pages and companies, and one per 22,000 open jobs (/sitemaps/pages.xml, /sitemaps/jobs-<n>.xml, which are always
// served). List pages and companies with too few jobs are left out (their pages say noindex), and closed jobs leave
// as soon as they close.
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

// Vercel refuses a response over 4.5 MB, which is reached well before Google's 50,000 links. At about 150 bytes a
// link this stays under 4 MB.
export const MAX_LINKS = 26_000;

// /sitemap.xml: everything in one file while it fits, else the index of files.
export async function sitemapXml() {
  const [pages, jobs] = await Promise.all([pageEntries(), openJobCount()]);
  if (jobs > SITEMAP_CHUNK || pages.length + jobs > MAX_LINKS) return sitemapIndex();
  return urlset([...pages, ...(await jobEntries(0))]);
}

export async function pageEntries(): Promise<Entry[]> {
  const now = new Date();
  const landings = allLandings();
  const counts = await Promise.all(landings.map((l) => countJobs(l.filter)));
  const companies = await listCompanies(50_000);
  return [
    { url: `${SITE_URL}/jobs`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE_URL}/companies`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.2 },
    ...landings.filter((_, i) => counts[i] >= MIN_INDEXABLE_JOBS).map((l) => ({ url: `${SITE_URL}${l.path}`, lastModified: now, changeFrequency: "daily", priority: l.kind === "role-country" ? 0.6 : 0.8 })),
    ...companies.filter((c) => c.jobs >= MIN_INDEXABLE_JOBS).map((c) => ({ url: `${SITE_URL}/companies/${c.slug}`, lastModified: new Date(c.latest), changeFrequency: "daily", priority: 0.5 })),
  ];
}

// No changefreq or priority: Google ignores both, and on every job they're a quarter of the file.
export async function jobEntries(chunk: number): Promise<Entry[]> {
  return (await sitemapJobs(chunk)).map((j) => ({ url: `${SITE_URL}/jobs/${j.slug}`, lastModified: j.lastModified }));
}
