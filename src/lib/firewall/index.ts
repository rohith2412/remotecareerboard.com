// The site's firewall. src/proxy.ts asks it about every page and API request before any work is done; it answers
// with a reason to refuse, or null. Layers, in order:
//   1. Never refused: scheduled jobs, Stripe's payment notices, sign-in callbacks, and addresses on the admin
//      panel's "always allow" list.
//   2. Bans: addresses caught earlier by the bot trap or the page limits.
//   3. Crawlers that claim to be Google or Bing must come from Google's or Bing's published addresses. A real one
//      is let through here, before any rule that only guesses; a fake one has only that request refused, not the
//      address: one fake claim from a shared network shouldn't lock everyone out.
//   4. Fixed rules (rules.ts): blocked addresses and countries, scraping tools, made-up browsers.
//   5. The bot trap: a link hidden from people and forbidden to crawlers by robots.txt. Only scrapers follow it.
//   6. Page limits: too many full page loads from one address, or (far more) from its neighbourhood of addresses,
//      in a minute or an hour. Only that address or neighbourhood is paused, for ten minutes.
// FIREWALL_MODE=log (in Vercel's environment variables) only logs what would be refused; FIREWALL_MODE=off turns
// the firewall off. Refusals show in Vercel's logs as lines starting with "[firewall]".
import { matches } from "./admin-rules";
import { claimedCrawler, isRealCrawler } from "./crawlers";
import { neighbourhood } from "./ip";
import { bannedReason, banFor, overLimit, type Limits } from "./memory";
import { alwaysAllowed, DECLARED_BOT, refuse, type Visit } from "./rules";
import { TRAP_PATH } from "./trap";

export { worthLogging } from "./memory";
export { TOO_MANY as TOO_MANY_PAGES };
export { refuse, type Visit } from "./rules";
export { TRAP_PATH } from "./trap";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Full page loads (not the small requests the site makes while you click around, nor the pages a browser preloads
// when you point at a link). Someone browsing hard in several tabs stays well under the limit for one address. A
// neighbourhood (a /24 of a home internet provider, say) is shared by many unrelated people, so it gets a far higher
// limit: it only catches a scraper that rotates through the addresses around it.
const PEOPLE: Limits = { perMinute: 60, perHour: 1000 };
const PEOPLE_AREA: Limits = { perMinute: 300, perHour: 5000 };
const DECLARED_BOTS: Limits = { perMinute: 120, perHour: 3000 };
const PAUSE = 10 * MINUTE;
export const TOO_MANY = "too many pages";

export type FirewallMode = "block" | "log" | "off";
export function firewallMode(): FirewallMode {
  const mode = process.env.FIREWALL_MODE;
  return mode === "log" || mode === "off" ? mode : "block";
}

export type Request = Visit & {
  // A full page load: a GET for a page, not an API call or the site's own in-app navigation.
  isPageLoad: boolean;
};

export async function inspect(r: Request, options: Parameters<typeof isRealCrawler>[2] = {}): Promise<string | null> {
  const now = r.now ?? Date.now();
  if (alwaysAllowed(r.path)) return null;
  if (r.rules && matches(r.ip, r.rules.allow)) return null;

  const area = neighbourhood(r.ip);
  const banned = bannedReason(r.ip, now) ?? bannedReason(area, now);
  if (banned) return `banned: ${banned}`;

  // Google and Bing first: a crawler proven by its address is never refused by the guesses below (a browser version
  // newer than expected, missing browser headers, the trap, the page limits). Search traffic is the whole point.
  const crawler = claimedCrawler(r.userAgent);
  if (crawler) {
    const real = await isRealCrawler(crawler, r.ip, { ...options, now });
    if (real === true && !(r.rules && matches(r.ip, r.rules.block))) return null;
    if (real === false) return `fake ${crawler} crawler`;
  }

  const fixed = refuse({ ...r, now });
  if (fixed) return fixed;

  if (r.path === TRAP_PATH || r.path.startsWith(`${TRAP_PATH}/`)) {
    banFor(r.ip, "bot trap", HOUR, now);
    return "bot trap";
  }

  if (r.isPageLoad) {
    const bot = DECLARED_BOT.test(r.userAgent);
    if (overLimit(`ip:${r.ip}`, bot ? DECLARED_BOTS : PEOPLE, now)) {
      banFor(r.ip, TOO_MANY, PAUSE, now);
      return TOO_MANY;
    }
    if (!bot && overLimit(area, PEOPLE_AREA, now)) {
      banFor(area, TOO_MANY, PAUSE, now);
      return TOO_MANY;
    }
  }
  return null;
}
