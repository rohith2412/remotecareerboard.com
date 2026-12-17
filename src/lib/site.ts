// The site's name and address in one place. Change SITE_NAME here (and NEXT_PUBLIC_SITE_URL in Vercel) to rename it.
export const SITE_NAME = "RemoteNorth";
export const SITE_TAGLINE = "Remote jobs open to people in the US and Canada";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

// The scraper's name, as company sites and job boards see it (and as their robots.txt can address it).
export const BOT_NAME = `${SITE_NAME}Bot`;
export const BOT_TOKEN = BOT_NAME.toLowerCase();
export const USER_AGENT = `${BOT_NAME}/1.0 (+${SITE_URL}/about#bot)`;

// List pages (a role, a country, a time zone, a company) are indexed only with at least this many live jobs.
export const MIN_INDEXABLE_JOBS = 5;
