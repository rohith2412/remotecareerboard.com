// Search titles, descriptions and Google's JobPosting markup for job pages, plus the small labels cards show.
import type { FullJob, JobCard } from "./data";
import { TZ_NAMES } from "./landings";
import { CA_PROVINCES, US_STATES, type TimeZone } from "./remote";
import { LEVELS } from "./roles";
import { fitTitle, SITE_URL } from "./site";
import { clipWords } from "./text";

const DAY = 86_400_000;
// How long a job page says it stays open; every check that still finds the job moves it forward.
const VALID_DAYS = 30;

export function formatMoney(n: number, currency = "USD") {
  const sym = currency === "CAD" ? "CA$" : "$";
  if (n >= 1000) return `${sym}${Math.round(n / 1000)}k`;
  return `${sym}${n % 1 ? n.toFixed(2) : n}`;
}

export function salaryLabel(j: Pick<JobCard, "salaryMin" | "salaryMax" | "salaryCurrency" | "salaryUnit">) {
  if (!j.salaryMin) return "";
  const range = j.salaryMax && j.salaryMax !== j.salaryMin ? `${formatMoney(j.salaryMin, j.salaryCurrency)}–${formatMoney(j.salaryMax, j.salaryCurrency)}` : formatMoney(j.salaryMin, j.salaryCurrency);
  return `${range}${j.salaryUnit === "HOUR" ? "/hr" : "/yr"}`;
}

export function timeZoneLabel(zones: string[]) {
  if (!zones.length || zones.includes("any")) return "";
  if (["ET", "CT", "MT", "PT"].every((z) => zones.includes(z))) return "North American hours";
  return `${zones.map((z) => TZ_NAMES[z as TimeZone] ?? z).join(" / ")} time`;
}

export function levelLabel(level: string) {
  return LEVELS.find((l) => l.slug === level)?.label ?? "";
}

export function postedAgo(iso: string, now = Date.now()) {
  const days = Math.floor((now - new Date(iso).getTime()) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

// Posted within the last two days: the "New" badge.
export function isFresh(iso: string, now = Date.now()) {
  return now - new Date(iso).getTime() < 2 * DAY;
}

export function regionNames(regions: string[]) {
  return regions.map((r) => (r.startsWith("US-") ? US_STATES[r.slice(3)] : CA_PROVINCES[r.slice(3)]) ?? r.slice(3));
}

// The job title without a trailing "at Company" or "(Remote)", which the search title adds itself.
export function bareTitle(job: Pick<JobCard, "title" | "companyName">) {
  const esc = job.companyName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const t = job.title
    .replace(new RegExp(`\\s+(at|@|-|–)\\s+${esc}$`, "i"), "")
    .replace(/\s*[-–,(|]\s*(fully\s+)?remote\b[^)]*\)?\s*$/i, "")
    .replace(/^\s*remote\s*[-–:|]\s*/i, "")
    .trim();
  return t || job.title;
}

function whereShort(countries: string[]) {
  return countries.length === 2 ? "US & Canada" : countries[0] === "CA" ? "Canada" : "US";
}

// "Senior Backend Engineer – Remote (US) at Acme": what people search, and true to the job.
// Most descriptive wording that fits Google's ~60 characters (see fitTitle); the full wording for share cards.
export function jobSeoTitle(job: Pick<JobCard, "title" | "companyName" | "countries">) {
  const t = bareTitle(job);
  return fitTitle(`${t} – Remote (${whereShort(job.countries)}) at ${job.companyName}`, `Remote ${t} at ${job.companyName}`, `${t} at ${job.companyName} (Remote)`, `${t} – Remote`, t);
}
export function jobShareTitle(job: Pick<JobCard, "title" | "companyName" | "countries">) {
  return `${bareTitle(job)} – Remote (${whereShort(job.countries)}) at ${job.companyName}`;
}

export function jobSeoDescription(job: FullJob, max = 158) {
  const facts = [job.locationLabel, salaryLabel(job), timeZoneLabel(job.timeZones), `Posted ${new Date(job.postedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`].filter(Boolean).join(" · ");
  const lead = `${job.companyName} is hiring a remote ${bareTitle(job)}. ${facts}.`;
  const rest = job.description.replace(/\s+/g, " ").trim();
  return clipWords(rest && lead.length < max - 30 ? `${lead} ${rest}` : lead, max);
}

export function validThrough(job: Pick<FullJob, "lastSeenAt">) {
  return new Date(new Date(job.lastSeenAt).getTime() + VALID_DAYS * DAY);
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Plain-text description as simple HTML for the markup: paragraphs and bullet lists.
export function descriptionHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length && lines.every((l) => /^[•\-*]\s/.test(l))) return `<ul>${lines.map((l) => `<li>${escapeHtml(l.replace(/^[•\-*]\s+/, ""))}</li>`).join("")}</ul>`;
      return `<p>${lines.map(escapeHtml).join("<br>")}</p>`;
    })
    .join("");
}

const EMPLOYMENT: [RegExp, string][] = [
  [/intern/i, "INTERN"],
  [/contract|freelance|consult/i, "CONTRACTOR"],
  [/temp|seasonal|fixed/i, "TEMPORARY"],
  [/part/i, "PART_TIME"],
  [/full|permanent|regular|salaried/i, "FULL_TIME"],
];

export function employmentType(job: Pick<FullJob, "employmentType" | "title">) {
  const text = `${job.employmentType} ${/\bintern(ship)?\b/i.test(job.title) ? "intern" : ""}`;
  return EMPLOYMENT.find(([re]) => re.test(text))?.[1] ?? "FULL_TIME";
}

// Google's JobPosting for a remote job: TELECOMMUTE, and who may apply (whole countries, or the states and
// provinces the job is limited to). No jobLocation: these jobs have no office to name.
export function jobPostingJsonLd(job: FullJob) {
  const requirements = job.regions.length
    ? job.regions.map((r) => ({ "@type": r.startsWith("US-") ? "State" : "AdministrativeArea", name: regionNames([r])[0] }))
    : job.countries.map((c) => ({ "@type": "Country", name: c === "CA" ? "Canada" : "USA" }));
  const org: Record<string, unknown> = { "@type": "Organization", name: job.companyName };
  if (job.companyDomain) org.sameAs = `https://${job.companyDomain}`;
  if (job.companyLogo) org.logo = job.companyLogo;
  const data: Record<string, unknown> = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: bareTitle(job),
    description: descriptionHtml(job.description || `${job.companyName} is hiring a remote ${bareTitle(job)}.`),
    identifier: { "@type": "PropertyValue", name: job.companyName, value: job.slug },
    datePosted: new Date(job.postedAt).toISOString(),
    validThrough: validThrough(job).toISOString(),
    employmentType: employmentType(job),
    hiringOrganization: org,
    jobLocationType: "TELECOMMUTE",
    applicantLocationRequirements: requirements.length === 1 ? requirements[0] : requirements,
    directApply: false,
    url: `${SITE_URL}/jobs/${job.slug}`,
  };
  if (job.salaryMin) {
    data.baseSalary = {
      "@type": "MonetaryAmount",
      currency: job.salaryCurrency ?? "USD",
      value: {
        "@type": "QuantitativeValue",
        ...(job.salaryMax && job.salaryMax !== job.salaryMin ? { minValue: job.salaryMin, maxValue: job.salaryMax } : { value: job.salaryMin }),
        unitText: job.salaryUnit === "HOUR" ? "HOUR" : "YEAR",
      },
    };
  }
  return data;
}

// JSON for a <script> tag: "<" escaped so a description can't close the tag.
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
