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

// Tries the likely addresses in turn; the first whose homepage names the company is its website.
export async function guessDomain(name: string, deps: Deps = defaultDeps): Promise<string> {
  // A short one-word name (Apex, Nice) is shared by many companies: a guess could show someone else's logo.
  if (!nameSpecificEnough(name)) return "";
  for (const domain of guessDomains(name)) {
    const res = await politeFetch(`https://${domain}`, { conditional: false, maxBytes: 1_000_000 }, deps).catch(() => null);
    if (!res || res.outcome !== "ok" || !res.body) continue;
    // Where it ended up counts only if it is still a name-matching site (not a marketplace it forwarded to).
    const landed = rootDomain(hostOf(res.finalUrl) || domain);
    if (!domainMatchesName(landed, name)) continue;
    if (pageNamesCompany(res.body, name)) return landed;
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
  if (!found.domain) found = { ...found, domain: await guessDomain(company.name, deps).catch(() => "") };
  return found;
}

// A company is looked up again after this long when nothing was found.
const RECHECK_MS = 7 * 86_400_000;

type IdentityCompany = CompanyRef & { _id: Types.ObjectId; logo?: string; identityCheckedAt?: Date };

// Makes sure a monitored company has its website and logo when its job board shows them (or its website can be
// guessed from its name). Saves what it finds on the company and its open jobs, and returns it.
export async function ensureIdentity(company: IdentityCompany, deps: Deps = defaultDeps): Promise<{ domain?: string; website?: string; logo?: string }> {
  if (company.logo && company.domain) return {};
  if (company.identityCheckedAt && Date.now() - new Date(company.identityCheckedAt).getTime() < RECHECK_MS) return {};
  const found = await findIdentity(company, deps).catch(() => ({ domain: "", logo: "" }));
  const learned: { domain?: string; website?: string; logo?: string } = {};
  if (found.domain && !company.domain) Object.assign(learned, { domain: found.domain, website: `https://${found.domain}` });
  if (found.logo && !company.logo) learned.logo = found.logo;
  await MonitoredCompany.updateOne({ _id: company._id }, { $set: { ...learned, identityCheckedAt: new Date() } });
  const jobFields = { ...(learned.domain ? { companyDomain: learned.domain } : {}), ...(learned.logo ? { companyLogo: learned.logo } : {}) };
  if (Object.keys(jobFields).length) await Job.updateMany({ company: company._id, closedAt: null }, { $set: jobFields });
  return learned;
}
