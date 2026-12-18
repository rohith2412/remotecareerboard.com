import type { Types } from "mongoose";
import { Job } from "@/models/Job";
import { MonitoredCompany } from "@/models/MonitoredCompany";
import { detectFromUrl } from "./detect";
import { politeFetch } from "./fetcher";
import { defaultDeps, type Deps } from "./http";

// Companies found by discovery come with only a job-board address, so their website (which the logo finder needs) is
// unknown. Their board page usually says it: Ashby lists the website and a square logo, Greenhouse either forwards to
// the company's own careers page or shows the company's logo, Lever shows the logo, and Workable's account details
// give both. When the board gives nothing, the website is guessed from the name and kept only if the site's own title
// names the company.
export type Identity = { domain: string; logo: string };

// Job boards, social sites and shared hosts: never a company's own website.
const NOT_COMPANY =
  /(^|\.)(greenhouse\.io|greenhouse\.com|lever\.co|ashbyhq\.com|workable\.com|recruitee\.com|myworkdayjobs\.com|myworkday\.com|smartrecruiters\.com|linkedin\.com|glassdoor\.com|indeed\.com|google\.com|googleapis\.com|gstatic\.com|facebook\.com|twitter\.com|x\.com|instagram\.com|youtube\.com|tiktok\.com|outlook\.com|microsoft\.com|cloudflare\.com|jsdelivr\.net|amazonaws\.com|cloudfront\.net|w3\.org|schema\.org|eeoc\.gov|dol\.gov)$/i;

const flat = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");

// The registrable part of a host: careers.acme.com → acme.com, jobs.acme.co.uk → acme.co.uk.
export function rootDomain(host: string): string {
  const h = host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  const parts = h.split(".");
  return parts.slice(/\.(co|com|org|net|ac|gov)\.[a-z]{2}$/.test(h) ? -3 : -2).join(".");
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

// Whether a domain plausibly belongs to the company: its name and the domain's first label overlap
// (Lucid Motors → lucidmotors.com, Weekday AI → weekday.works, Base Power → basepowercompany.com).
export function domainMatchesName(domain: string, name: string): boolean {
  const label = flat(domain.split(".")[0]);
  const n = flat(name);
  if (label.length < 3 || n.length < 3) return false;
  return n.includes(label) || label.includes(n) || (label.length >= 5 && n.length >= 5 && label.slice(0, 5) === n.slice(0, 5));
}

// The company's own site among the page's links: the most linked domain that matches its name.
function linkedDomain(html: string, name: string): string {
  const counts = new Map<string, number>();
  for (const m of html.matchAll(/href=["'](https?:\/\/[^"'\s>]+)/gi)) {
    const host = hostOf(m[1]);
    if (!host || NOT_COMPANY.test(host)) continue;
    const root = rootDomain(host);
    if (domainMatchesName(root, name)) counts.set(root, (counts.get(root) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

const unescape = (s: string) => s.replace(/\\u002F/gi, "/").replace(/\\\//g, "/").replace(/&amp;/g, "&");

// Reads the company's website and logo from its board page. finalUrl is where the board address ended up after
// redirects: a board that forwards to the company's own site gives the domain directly.
export function readIdentity(type: string, html: string, finalUrl: string, name: string): Identity {
  const landed = hostOf(finalUrl);
  // Only when the site it forwards to is plausibly the company's own (some forward to a shared hiring site).
  const forwarded = landed && !NOT_COMPANY.test(landed) && domainMatchesName(rootDomain(landed), name) ? rootDomain(landed) : "";

  if (type === "ashby") {
    const site = unescape(html.match(/"publicWebsite"\s*:\s*"([^"]+)"/)?.[1] ?? "");
    const host = hostOf(site);
    const logo = unescape(html.match(/"logoSquareImageUrl"\s*:\s*"(https:[^"]+)"/)?.[1] ?? "");
    return { domain: host && !NOT_COMPANY.test(host) ? rootDomain(host) : forwarded || linkedDomain(html, name), logo };
  }
  if (type === "greenhouse") {
    const logo = unescape(html.match(/<img[^>]+src=["'](https:\/\/[^"']+\/logos\/[^"']+)["']/i)?.[1] ?? "");
    return { domain: forwarded || linkedDomain(html, name), logo };
  }
  if (type === "lever") {
    const logo = unescape(html.match(/main-header-logo[^>]*>\s*<img[^>]+src=["'](https:\/\/[^"']+)["']/i)?.[1] ?? "");
    return { domain: forwarded || linkedDomain(html, name), logo };
  }
  if (type === "workable") {
    // The account details (JSON): the company's own website and logo.
    try {
      const account = JSON.parse(html) as { url?: string; logo?: string };
      const host = hostOf(account.url ?? "");
      return { domain: host && !NOT_COMPANY.test(host) ? rootDomain(host) : "", logo: /^https:\/\//.test(account.logo ?? "") ? account.logo! : "" };
    } catch {
      return { domain: "", logo: "" };
    }
  }
  return { domain: forwarded || linkedDomain(html, name), logo: "" };
}

const BOARD_PAGE: Record<string, (token: string) => string> = {
  ashby: (t) => `https://jobs.ashbyhq.com/${encodeURIComponent(t)}`,
  greenhouse: (t) => `https://boards.greenhouse.io/${encodeURIComponent(t)}`,
  lever: (t) => `https://jobs.lever.co/${encodeURIComponent(t)}`,
  workable: (t) => `https://apply.workable.com/api/v1/accounts/${encodeURIComponent(t)}`,
};

// Words that say what kind of company it is rather than which: dropped when guessing its website from its name.
const GENERIC = /\b(inc|llc|ltd|corp|corporation|co|company|group|holdings|technologies|technology|tech|labs?|ai|usa|us|the|health|systems?|software|solutions)\b/gi;

// Addresses a company named like this would most likely use: acme.com, acme.ai, acme.io, acmerobotics.com.
export function guessDomains(name: string): string[] {
  const full = flat(name);
  const core = flat(name.replace(GENERIC, " "));
  const out: string[] = [];
  for (const base of [full, core]) {
    if (base.length < 3) continue;
    for (const tld of ["com", "ai", "io", "co"]) out.push(`${base}.${tld}`);
  }
  return [...new Set(out)].slice(0, 8);
}

// Whether a homepage is the company's: its title (or site name) names the company, and it isn't a parked domain.
export function pageNamesCompany(html: string, name: string): boolean {
  const title = [html.match(/<title[^>]*>([^<]{1,300})/i)?.[1], html.match(/property=["']og:site_name["'][^>]*content=["']([^"']{1,200})/i)?.[1]]
    .filter(Boolean)
    .join(" ");
  if (!title || /for sale|buy this domain|domain (is|may be)|parked|coming soon|godaddy|hugedomains|dan\.com/i.test(title)) return false;
  const t = flat(title);
  const core = flat(name.replace(GENERIC, " "));
  return t.includes(flat(name)) || (core.length >= 4 && t.includes(core));
}

// Whether a name is distinctive enough to guess a website from: more than one word, or one word of 6+ letters.
export function nameSpecificEnough(name: string): boolean {
  const words = name.replace(GENERIC, " ").trim().split(/\s+/).filter((w) => flat(w).length > 0);
  return words.length > 1 || flat(name.replace(GENERIC, " ")).length >= 6;
}

// The company's account name on its job board, without the board's own additions: amgen.wd1/careers → amgen,
// guidepointsecurity → guidepointsecurity, wurljobs → wurl, utilisave-llc-1 → utilisave.
export function boardAccount(type?: string, token?: string, { raw = false } = {}): string {
  if (!token) return "";
  let account = (type === "workday" ? token.split(".")[0] : token.split("/")[0]).toLowerCase();
  if (raw) return flat(account.replace(/[-_]?\d+$/, ""));
  for (let i = 0; i < 3; i++) account = account.replace(/[-_]?(\d+|jobs|careers|hiring|inc|llc|corp|corporation|internships?)$/, "");
  return flat(account);
}

// Whether the board account is the company's name (Amgen on amgen.wd1, GuidePoint Security on
// guidepointsecurity): a second, independent sign that <account>.com is its website.
export function accountNamesCompany(account: string, name: string): boolean {
  if (account.length < 3) return false;
  // The whole name, the name without words like "Inc" or "Systems", or its first word (ICF International → icf,
  // Allstate Insurance Company → allstate).
  const first = flat(name.trim().split(/\s+/)[0] ?? "");
  return account === flat(name) || account === flat(name.replace(GENERIC, " ")) || account === first;
}

// Tries the likely addresses in turn; the first whose homepage names the company is its website. account is the
// company's job-board account name, when known.
export async function guessDomain(name: string, deps: Deps = defaultDeps, account = "", rawAccount = ""): Promise<string> {
  const vouched = accountNamesCompany(account, name);
  // A short one-word name (Apex, Nice) is shared by many companies: a guess could show someone else's logo. Unless
  // the job board's account is that same name, which pins it down (Amgen's board is amgen.wd1 → amgen.com).
  if (!nameSpecificEnough(name) && !vouched) return "";
  // The account as the board has it first (wexinc → wexinc.com), then without its suffix (wex.com).
  const byAccount = vouched ? [...new Set([rawAccount, account].filter((a) => a.length >= 3).map((a) => `${a}.com`))] : [];
  // An account that only resembles the name (ensemblehp for Ensemble Health Partners) is tried too, but its page
  // must name the company in full, like any other guess.
  const lookalike = !vouched && account.length >= 3 && domainMatchesName(`${account}.com`, name) ? [`${account}.com`] : [];
  for (const domain of [...new Set([...byAccount, ...lookalike, ...guessDomains(name)])]) {
    // Short names only get the addresses their board account vouches for.
    if (!nameSpecificEnough(name) && !byAccount.includes(domain)) continue;
    const res = await politeFetch(`https://${domain}`, { conditional: false, maxBytes: 3_000_000 }, deps).catch(() => null);
    // A big company's site often turns robots away, or is larger than we read; with the name and the board account
    // agreeing, that address is still theirs.
    if (byAccount.includes(domain) && res && ["blocked", "rate_limited", "robots_disallowed", "too_large"].includes(res.outcome)) return domain;
    if (!res || res.outcome !== "ok" || !res.body) continue;
    // Where it ended up counts only if it is still a name-matching site (not a marketplace it forwarded to).
    const landed = rootDomain(hostOf(res.finalUrl) || domain);
    if (!domainMatchesName(landed, name)) continue;
    // The account's own site may call the company by the account's word alone (ICF for ICF International).
    if (pageNamesCompany(res.body, name) || (byAccount.includes(domain) && pageNamesCompany(res.body, account))) return landed;
  }
  return "";
}

type CompanyRef = { name: string; domain?: string; careerPageType?: string; atsToken?: string; link?: string };

// Reads the board page once, politely (robots.txt, per-host spacing); a company not watched by the engine is placed
// on its board by one of its job links. When the board gives no website, it is guessed from the name.
export async function findIdentity(company: CompanyRef, deps: Deps = defaultDeps): Promise<Identity> {
  let { careerPageType: type, atsToken: token } = company;
  if ((!type || !token) && company.link) ({ type, token } = detectFromUrl(company.link));
  let found: Identity = { domain: "", logo: "" };
  const page = type && token ? BOARD_PAGE[type]?.(token) : undefined;
  if (page) {
    const res = await politeFetch(page, { conditional: false, maxBytes: 3_000_000 }, deps).catch(() => null);
    if (res?.outcome === "ok" && res.body) found = readIdentity(type!, res.body, res.finalUrl, company.name);
  }
  if (!found.domain) found = { ...found, domain: await guessDomain(company.name, deps, boardAccount(type, token), boardAccount(type, token, { raw: true })).catch(() => "") };
  return found;
}

// A company is looked up again after this long when nothing was found.
const RECHECK_MS = 7 * 86_400_000;

// The best square icon a homepage declares: its phone home-screen icon (apple-touch-icon, usually 180px), else an SVG
// or large (96px+) icon, else an icon image of unstated size (often large). Tiny or .ico favicons and Safari's one-colour
// mask icon are skipped. "" when there's none.
export function siteIconFrom(html: string, pageUrl: string): string {
  let best = { url: "", score: 0 };
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const attr = (name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1]?.trim() ?? "";
    const rel = attr("rel").toLowerCase();
    const href = attr("href");
    if (!href || href.startsWith("data:") || rel.includes("mask-icon") || !/(^|\s)(apple-touch-icon(-precomposed)?|icon)(\s|$)/.test(rel)) continue;
    const size = Math.max(0, ...[...attr("sizes").matchAll(/(\d+)x\d+/gi)].map((m) => Number(m[1])));
    const svg = /\.svg(\?|$)/i.test(href) || /svg/i.test(attr("type"));
    const unsized = !size && /\.(png|webp|jpe?g)(\?|$)/i.test(href);
    const score = rel.includes("apple-touch-icon") ? 1000 + (size || 180) : svg ? 900 : size >= 96 ? size : unsized ? 90 : 0;
    if (score <= best.score) continue;
    let url: string;
    try {
      url = new URL(href, pageUrl).toString();
    } catch {
      continue;
    }
    if (url.startsWith("https://") && url.length <= 500) best = { url, score };
  }
  return best.url;
}

// Google's public favicon service: the icon Google already holds for a domain, loaded by the visitor's browser. Used
// when the company's own site has no usable icon or its robots.txt asks bots to stay out, so we never read the site.
export const FAVICON_SERVICE = "https://www.google.com/s2/favicons";
export const faviconFor = (domain: string) => `${FAVICON_SERVICE}?domain=${encodeURIComponent(domain)}&sz=128`;

// Reads the company's homepage once (politely, like every other fetch) for its square icon.
export async function findSiteIcon(domain: string, deps: Deps = defaultDeps): Promise<string> {
  const res = await politeFetch(`https://${domain}`, { conditional: false, maxBytes: 2_000_000 }, deps).catch(() => null);
  if (!res || res.outcome !== "ok" || !res.body) return "";
  return siteIconFrom(res.body, res.finalUrl || `https://${domain}/`);
}

type IdentityCompany = CompanyRef & { _id: Types.ObjectId; logo?: string; identityCheckedAt?: Date; iconCheckedAt?: Date };

// Makes sure a monitored company has its website and logo when its job board shows them (or its website can be
// guessed from its name). Saves what it finds on the company and its open jobs, and returns it.
export async function ensureIdentity(company: IdentityCompany, deps: Deps = defaultDeps): Promise<{ domain?: string; website?: string; logo?: string }> {
  const due = (at?: Date) => !at || Date.now() - new Date(at).getTime() >= RECHECK_MS;
  const learned: { domain?: string; website?: string; logo?: string } = {};
  const set: Record<string, unknown> = {};
  // Website and board logo, until both are known.
  if (!(company.logo && company.domain) && due(company.identityCheckedAt)) {
    const found = await findIdentity(company, deps).catch(() => ({ domain: "", logo: "" }));
    if (found.domain && !company.domain) Object.assign(learned, { domain: found.domain, website: `https://${found.domain}` });
    if (found.logo && !company.logo) learned.logo = found.logo;
    set.identityCheckedAt = new Date();
  }
  // A square icon beats the board's logo, which is often a wide banner or missing: the website's own, else Google's
  // copy of it. A fallback icon is looked for again weekly in case the site adds one.
  const domain = learned.domain || company.domain;
  const fallback = !company.logo || company.logo.startsWith(FAVICON_SERVICE);
  if (domain && (!company.iconCheckedAt || (fallback && due(company.iconCheckedAt)))) {
    const logo = (await findSiteIcon(domain, deps).catch(() => "")) || faviconFor(domain);
    if (logo !== company.logo) learned.logo = logo;
    set.iconCheckedAt = new Date();
  }
  if (!Object.keys(set).length) return {};
  await MonitoredCompany.updateOne({ _id: company._id }, { $set: { ...learned, ...set } });
  const jobFields = { ...(learned.domain ? { companyDomain: learned.domain } : {}), ...(learned.logo ? { companyLogo: learned.logo } : {}) };
  if (Object.keys(jobFields).length) await Job.updateMany({ company: company._id, closedAt: null }, { $set: jobFields });
  return learned;
}
