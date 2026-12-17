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
