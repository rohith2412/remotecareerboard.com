// The site's name and address in one place. Change SITE_NAME here (and NEXT_PUBLIC_SITE_URL in Vercel) to rename it.
export const SITE_NAME = "Remote Career Board";
export const SITE_DOMAIN = "remotecareerboard.com";
export const SITE_TAGLINE = "Remote jobs open to people in the US and Canada";
// NEXT_PUBLIC_SITE_URL wins; without it, the live Vercel site uses the real domain and everything else localhost.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_ENV === "production" ? `https://${SITE_DOMAIN}` : "http://localhost:3000")).replace(/\/+$/, "");

// The scraper's name, as company sites and job boards see it (and as their robots.txt can address it).
export const BOT_NAME = "RemoteCareerBoardBot";
export const BOT_TOKEN = BOT_NAME.toLowerCase();
export const USER_AGENT = `${BOT_NAME}/1.0 (+${SITE_URL}/about#bot)`;

// List pages (a role, a country, a time zone, a company) are indexed only with at least this many live jobs.
export const MIN_INDEXABLE_JOBS = 5;

// Google shows about 60 characters of a title. Takes the wordings to try, most descriptive first, and returns the first
// that fits: with " | Remote Career Board" added when there's room, else alone. Else the shortest.
const TITLE_MAX = 60;
const TITLE_SUFFIX = ` | ${SITE_NAME}`;
export function fitTitle(...options: string[]): string | { absolute: string } {
  for (const o of options) {
    if (o.length + TITLE_SUFFIX.length <= TITLE_MAX) return o;
    if (o.length <= TITLE_MAX) return { absolute: o };
  }
  return { absolute: [...options].sort((a, b) => a.length - b.length)[0] };
}

// Structured data for search engines: the trail of pages above this one.
export function breadcrumbJsonLd(trail: [name: string, path: string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
  };
}
