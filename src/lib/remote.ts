// Decides whether a job is remote and open to people in the US and/or Canada, and records where exactly: which
// countries, which states or provinces when it is limited to some, and which time zones it asks for. Everything is
// read with regular expressions from what the job board says (locations, title, description); no AI is involved.
//
// A job is kept when it is remote (or remote-first with a remote option) and open to the US or Canada. On-site and
// hybrid-only jobs, and remote jobs limited to other countries ("Remote - UK", "Remote, EMEA"), are left out. A bare
// "Remote" that names no country is kept only when the description shows it is open to the US or Canada; until the
// description has been read it is "maybe".
import { ELSEWHERE } from "./geo";
import { jobCountries } from "./job-location";

export type Country = "US" | "CA";
export const TIME_ZONES = ["PT", "MT", "CT", "ET", "AT"] as const;
export type TimeZone = (typeof TIME_ZONES)[number];

export type RemoteInfo = {
  countries: Country[];
  // "US-TX", "CA-ON": only when the job is limited to some states or provinces.
  regions: string[];
  // The time zones the job asks for, or ["any"] when it names none.
  timeZones: (TimeZone | "any")[];
  label: string;
};

export type Verdict = { status: "remote"; info: RemoteInfo } | { status: "maybe"; reason: string } | { status: "reject"; reason: string };

export type RemoteInput = { title: string; locations: string[]; remote: boolean; description?: string; salary?: string };

// ---- States and provinces ----

export const US_STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky",
  LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri",
  MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island",
  SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington",
  WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", DC: "District of Columbia",
};
export const CA_PROVINCES: Record<string, string> = {
  AB: "Alberta", BC: "British Columbia", MB: "Manitoba", NB: "New Brunswick", NL: "Newfoundland and Labrador", NS: "Nova Scotia",
  NT: "Northwest Territories", NU: "Nunavut", ON: "Ontario", PE: "Prince Edward Island", QC: "Quebec", SK: "Saskatchewan", YT: "Yukon",
};

const nameRe = (names: string[]) => new RegExp(`\\b(${names.map((n) => n.toLowerCase().replace(/ /g, "\\s+")).join("|")})\\b`, "gi");
// "Washington" alone is usually the city or a street; only "Washington State" counts as the state in free text.
const STATE_NAMES = nameRe(Object.values(US_STATES).filter((n) => n !== "Washington" && n !== "District of Columbia").concat(["Washington State"]));
const PROVINCE_NAMES = nameRe([...Object.values(CA_PROVINCES), "Newfoundland", "Québec"]);
const STATE_BY_NAME = Object.fromEntries(Object.entries(US_STATES).map(([c, n]) => [n.toLowerCase(), c]));
const PROVINCE_BY_NAME = Object.fromEntries(Object.entries(CA_PROVINCES).map(([c, n]) => [n.toLowerCase(), c]));
PROVINCE_BY_NAME["newfoundland"] = "NL";
PROVINCE_BY_NAME["québec"] = "QC";
STATE_BY_NAME["washington state"] = "WA";

// States and provinces a piece of text names. Two-letter codes count only in capitals and only in short place text.
// Big metro areas as boards write them in remote places ("Remote - NYC", "Remote - Toronto"). Only used on places,
// never on descriptions, where a city is usually just where the company has an office.
const METROS: [RegExp, string][] = [
  [/\b(new york city|nyc|new york metro|brooklyn|manhattan)\b/i, "US-NY"],
  [/\b(san francisco|sf bay area|bay area|silicon valley|san jose|oakland|palo alto|mountain view|los angeles|san diego|sacramento|irvine)\b/i, "US-CA"],
  [/\b(seattle|bellevue|redmond)\b/i, "US-WA"],
  [/\b(austin|dallas|houston|san antonio|fort worth)\b/i, "US-TX"],
  [/\b(chicago)\b/i, "US-IL"],
  [/\b(boston)\b/i, "US-MA"],
  [/\b(denver|boulder)\b/i, "US-CO"],
  [/\b(atlanta)\b/i, "US-GA"],
  [/\b(miami|tampa|orlando)\b/i, "US-FL"],
  [/\b(phoenix|scottsdale|tempe)\b/i, "US-AZ"],
  [/\b(salt lake city)\b/i, "US-UT"],
  [/\b(minneapolis)\b/i, "US-MN"],
  [/\b(philadelphia|pittsburgh)\b/i, "US-PA"],
  [/\b(washington,?\s*d\.?c\.?)\b/i, "US-DC"],
  [/\b(nashville)\b/i, "US-TN"],
  [/\b(charlotte|raleigh|durham)\b/i, "US-NC"],
  [/\b(detroit)\b/i, "US-MI"],
  [/\b(las vegas)\b/i, "US-NV"],
  [/\b(baltimore)\b/i, "US-MD"],
  [/\b(toronto|ottawa|waterloo|mississauga)\b/i, "CA-ON"],
  [/\b(montr[eé]al|quebec city)\b/i, "CA-QC"],
  [/\b(vancouver|burnaby)\b/i, "CA-BC"],
  [/\b(calgary|edmonton)\b/i, "CA-AB"],
  [/\b(winnipeg)\b/i, "CA-MB"],
  [/\b(halifax)\b/i, "CA-NS"],
];

// caState: read a bare "CA" as California (the job's other places are all in the US).
export function regionsIn(text: string, { codes = true, cities = false, caState = false } = {}): string[] {
  const out = new Set<string>();
  if (cities) for (const [re, region] of METROS) if (re.test(text)) out.add(region);
  for (const m of text.matchAll(STATE_NAMES)) out.add(`US-${STATE_BY_NAME[m[1].toLowerCase().replace(/\s+/g, " ")]}`);
  for (const m of text.matchAll(PROVINCE_NAMES)) out.add(`CA-${PROVINCE_BY_NAME[m[1].toLowerCase().replace(/\s+/g, " ")]}`);
  if (codes) {
    const matches = [...text.matchAll(/(^|[\s,(/:;-])([A-Z]{2})(?=$|[\s,)/;.-])/g)];
    const found = matches.map((m) => m[2]);
    const stateCodes = found.filter((c) => US_STATES[c] && c !== "CA");
    for (const m of matches) {
      const c = m[2];
      if (c === "CA") {
        // "Remote - CA" alone is usually Canada; "San Francisco, CA" and "CA, OR, WA" are California.
        const afterCity = /[a-z]\s*,\s*$/.test(text.slice(0, m.index! + m[1].length));
        out.add(stateCodes.length || afterCity || caState ? "US-CA" : "CA");
        continue;
      }
      if (US_STATES[c]) out.add(`US-${c}`);
      else if (CA_PROVINCES[c]) out.add(`CA-${c}`);
    }
  }
  return [...out];
}

// ---- Time zones ----

const OFFSET_ZONE: Record<number, TimeZone> = { 3: "AT", 4: "AT", 5: "ET", 6: "CT", 7: "MT", 8: "PT" };
const ZONE_WORDS: [RegExp, TimeZone][] = [
  [/\b(eastern)\s+(standard\s+|daylight\s+)?(time|timezone|time\s*zone|hours|tz)\b/i, "ET"],
  [/\b(central)\s+(standard\s+|daylight\s+)?(time|timezone|time\s*zone|hours|tz)\b/i, "CT"],
  [/\b(mountain)\s+(standard\s+|daylight\s+)?(time|timezone|time\s*zone|hours|tz)\b/i, "MT"],
  [/\b(pacific)\s+(standard\s+|daylight\s+)?(time|timezone|time\s*zone|hours|tz)\b/i, "PT"],
  [/\b(atlantic)\s+(standard\s+|daylight\s+)?(time|timezone|time\s*zone|hours|tz)\b/i, "AT"],
  [/\b(EST|EDT)\b/, "ET"],
  [/\b(CST|CDT)\b/, "CT"],
  [/\b(MST|MDT)\b/, "MT"],
  [/\b(PST|PDT)\b/, "PT"],
  [/\b(ADT)\b/, "AT"],
];
// Two-letter zones only next to a time ("9am-5pm ET", "ET hours", "ET/PT").
const SHORT_ZONES = [
  /(?:\d\s*(?:am|pm|a\.m\.|p\.m\.)?\s*|\b(?:hours|overlap|in|within)\s+)(ET|CT|MT|PT)\b/g,
  /\b(ET|CT|MT|PT)\s*(?:time|hours|time\s*zone|timezone|business hours|working hours)\b/g,
  /\b(ET|CT|MT|PT)\s*(?:\/|or|and|to|-)\s*(ET|CT|MT|PT)\b/g,
];
const ALL_NORTH_AMERICA = /\b(north american?|us|u\.s\.|usa|united states|canadian|continental us)\s+(time\s*zones?|timezones?|business hours|working hours|hours)\b|\bany\s+(us|u\.s\.|north american)\s+time\s*zone/i;

export function timeZonesIn(text: string): TimeZone[] {
  const found = new Set<TimeZone>();
  for (const [re, tz] of ZONE_WORDS) if (re.test(text)) found.add(tz);
  for (const re of SHORT_ZONES) for (const m of text.matchAll(re)) for (const z of m.slice(1)) if (z) found.add(z as TimeZone);
  // "UTC-5 to UTC-8", "GMT-8", "UTC−5 – −8"
  for (const m of text.matchAll(/\b(?:UTC|GMT)\s*([-−–])\s*(\d{1,2})(?::?\d{2})?(?:\s*(?:to|-|–|—|and|through)\s*(?:(?:UTC|GMT)\s*)?[-−–]\s*(\d{1,2}))?/gi)) {
    const a = Number(m[2]);
    const b = m[3] ? Number(m[3]) : a;
    for (let h = Math.min(a, b); h <= Math.max(a, b); h++) if (OFFSET_ZONE[h]) found.add(OFFSET_ZONE[h]);
  }
  if (!found.size && ALL_NORTH_AMERICA.test(text)) for (const z of ["ET", "CT", "MT", "PT"] as TimeZone[]) found.add(z);
  return TIME_ZONES.filter((z) => found.has(z));
}

// ---- Places ----

const REMOTE_PLACE = /\b(remote(ly)?|work from home|work-from-home|wfh|telecommut\w*|anywhere|distributed|virtual)\b/i;
const ANYWHERE = /\b(anywhere|worldwide|world\s*wide|global(ly)?|international|any\s*where|any location)\b/i;
const NORTH_AMERICA_SCOPE = /\b(north america|north american|americas|namer|amer|n\.\s?america)\b|\bNA\b/i;
const US_SCOPE = /\b(united states|usa|u\.s\.a?\.?|us)\b/i;
const CA_SCOPE = /\b(canada|canadian)\b|\bCAN\b/i;
const HYBRID = /\bhybrid\b/i;
// Titles sometimes say where a remote job is open when its places don't.
const TITLE_ELSEWHERE = new RegExp(`(?:[-–(,|/]|\\bremote\\b)\\s*(?:remote\\s*[-–,]?\\s*)?${ELSEWHERE.source}`, "i");
const TITLE_HERE = /\b(us|usa|u\.s\.|united states|canada|north america|americas|amer)\b/i;

type Scope = { countries: Set<Country>; regions: string[]; anywhere: boolean; elsewhere: boolean };

// Where a remote place is open: "Remote - US" → US; "Remote (Canada)" → CA; "Remote, North America" → both;
// "Remote - Texas" → US limited to TX; "Remote - EMEA" → elsewhere; "Remote" → nothing named.
export function remoteScope(place: string, { caState = false } = {}): Scope {
  const text = place.replace(REMOTE_PLACE, " ").replace(/\s+/g, " ").trim();
  const countries = new Set<Country>();
  if (NORTH_AMERICA_SCOPE.test(text)) {
    countries.add("US");
    countries.add("CA");
  }
  if (US_SCOPE.test(text)) countries.add("US");
  if (CA_SCOPE.test(text)) countries.add("CA");
  const found = regionsIn(text, { cities: true, caState });
  const regions = found.filter((r) => r !== "CA");
  if (found.includes("CA")) countries.add("CA");
  for (const r of regions) countries.add(r.slice(0, 2) as Country);
  if (!countries.size) for (const c of jobCountries(text)) if (c === "United States" || c === "Canada") countries.add(c === "Canada" ? "CA" : "US");
  const elsewhere = ELSEWHERE.test(text) || /\bindia\b/i.test(text);
  return { countries, regions, anywhere: !countries.size && ANYWHERE.test(text), elsewhere };
}

// Splits "A or B", "A; B", "A | B" outside parentheses ("Remote (US or Canada)" stays whole).
export function splitPlaces(location: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < location.length; i++) {
    const ch = location[i];
    if (ch === "(" || ch === "[") depth++;
    if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    if (depth === 0) {
      const sep = location.slice(i).match(/^(\s+or\s+|;|\s\|\s|\s+\/\s+)/i);
      if (sep) {
        parts.push(cur);
        cur = "";
        i += sep[0].length - 1;
        continue;
      }
    }
    cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function officeCountries(place: string): Country[] {
  return jobCountries(place).flatMap((c) => (c === "United States" ? ["US" as const] : c === "Canada" ? ["CA" as const] : []));
}

// ---- Descriptions ----

const PLACE_WORDS = "(?:in|within|across|from|throughout|based in|located in|reside in|residing in|live in|living in|anywhere in|work from|working from)";
const DESC_US = new RegExp(`\\b${PLACE_WORDS}\\s+(?:the\\s+)?(?:US|U\\.S\\.A?\\.?|USA|United States|contiguous US|continental US|lower 48)\\b|\\b(?:US|U\\.S\\.)[- ]based\\b|\\b(?:US|U\\.S\\.|United States)\\s+(?:residents?|citizens?|citizenship|persons?|work authori[sz]ation|time\\s*zones?)\\b|\\bauthori[sz]ed to work in the (?:US|U\\.S\\.|United States)\\b|\\bpay transparency\\b|\\b(?:US|U\\.S\\.) (?:only|remote)\\b`, "i");
const DESC_CA = new RegExp(`\\b${PLACE_WORDS}\\s+Canada\\b|\\bCanada[- ]based\\b|\\bCanadian\\s+(?:residents?|citizens?|time\\s*zones?)\\b|\\bauthori[sz]ed to work in Canada\\b|\\bCanada (?:only|remote)\\b`, "i");
const DESC_NA = new RegExp(`\\b${PLACE_WORDS}\\s+(?:the\\s+)?North America\\b|\\bNorth America[- ]based\\b|\\b(?:US|U\\.S\\.|United States)\\s+(?:or|and|&|\\/)\\s+Canada\\b|\\bCanada\\s+(?:or|and|&|\\/)\\s+(?:the\\s+)?(?:US|U\\.S\\.|United States)\\b`, "i");
const DESC_ELSEWHERE = new RegExp(`\\b${PLACE_WORDS}\\s+(?:the\\s+|one of the following countries:?\\s+)?${ELSEWHERE.source}`, "i");
const DESC_NOT_REMOTE = /\b(this|the) (role|position|job) is not (a )?remote\b|\bnot (a )?remote (role|position)\b|\bno remote (work|option)\b/i;
const DESC_IN_OFFICE = /\b(\d|one|two|three|four|five)\s+days?\s+(a|per|each)\s+week\s+(in|at|from)\s+(the|our|an?)\s+(office|hub|studio|campus)\b|\bin[- ]office\s+(\d|one|two|three|four)\s+days\b|\bhybrid\s+(role|position|schedule|work model|working model)\b|\bmust (be able to )?commute\b|\b(this|the) (role|position) is (fully )?on-?site\b/i;
const DESC_REMOTE = /\b(this|the) (role|position|job|opportunity) is (a )?(fully |100% |completely |entirely )?remote\b|\b(fully|100%|completely|entirely) remote\b|\bremote[- ]first\b|\bremote (role|position|opportunity)\b|\bwork (remotely|from home|from anywhere)\b/i;
// "open to candidates in the following states: ...", "we hire in AZ, CO, ...", "must reside in Texas".
const STATE_LIST = /\b(following|these|eligible|approved|select(ed)?|registered|hiring)\s+(u\.?s\.?\s+)?(states|provinces|locations)\b([^.\n]{0,500})/i;
const MUST_RESIDE = /\b(must|required to|need to|should)\s+(reside|live|be located|be based)\s+in\s+([^.\n]{2,300})/i;

export function descriptionRegions(text: string): string[] {
  const list = text.match(STATE_LIST);
  if (list) {
    const found = regionsIn(list[5]);
    if (found.length) return found.filter((r) => r !== "CA");
  }
  const reside = text.match(MUST_RESIDE);
  if (reside) return regionsIn(reside[3], { codes: false });
  return [];
}

// ---- Money ----

// "$120,000 - $150,000", "$120K–$150K", "CA$90,000 to CA$110,000", "USD 45 - 60 per hour".
const MONEY = /(CA\$|C\$|US\$|\$|USD\s?|CAD\s?)\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?([kK])?\s*(?:USD|CAD)?\s*(?:-|–|—|to)\s*(?:CA\$|C\$|US\$|\$|USD\s?|CAD\s?)?\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?([kK])?\s*(USD|CAD)?/;

export type Salary = { min: number; max: number; currency: "USD" | "CAD"; unit: "YEAR" | "HOUR" };

export function parseSalary(text: string, fallbackCurrency: "USD" | "CAD" = "USD"): Salary | null {
  if (!text) return null;
  const m = text.match(MONEY);
  if (!m) return null;
  const num = (v: string, k?: string) => Number(v.replace(/,/g, "")) * (k ? 1000 : 1);
  let min = num(m[2], m[3]);
  let max = num(m[4], m[5] ?? m[3]);
  if (m[3] && !m[5] && max < 1000) max *= 1000;
  if (min > max) [min, max] = [max, min];
  const after = text.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 40);
  const before = text.slice(Math.max(0, (m.index ?? 0) - 60), m.index ?? 0);
  const hourly = /\b(per hour|an hour|\/\s*h(ou)?r|hourly)\b/i.test(after) || (/\bhourly\b/i.test(before) && max < 1000) || max < 500;
  const unit = hourly ? "HOUR" : "YEAR";
  if (unit === "YEAR" && (min < 15_000 || max > 2_000_000)) return null;
  if (unit === "HOUR" && (min < 8 || max > 1000)) return null;
  const cur = `${m[1]} ${m[6] ?? ""}`;
  const currency = /CA\$|C\$|CAD/.test(cur) ? "CAD" : /US\$|USD/.test(cur) ? "USD" : fallbackCurrency;
  return { min, max, currency, unit };
}

// The pay range a description states, when it states one near words about pay.
export function salaryFromDescription(text: string, fallbackCurrency: "USD" | "CAD" = "USD"): Salary | null {
  for (const m of text.matchAll(/\b(salary|compensation|pay|base|wage|ote|on-target earnings|hiring range|pay range|rate)\b/gi)) {
    const window = text.slice(m.index!, m.index! + 400);
    const s = parseSalary(window, fallbackCurrency);
    if (s) return s;
  }
  return null;
}

export function annualMin(s: Salary | null) {
  if (!s) return 0;
  return s.unit === "HOUR" ? Math.round(s.min * 2080) : s.min;
}

// ---- The verdict ----

export function remoteLabel(countries: Country[], regions: string[]) {
  const where = countries.length === 2 ? "US & Canada" : countries[0] === "CA" ? "Canada" : "US";
  if (!regions.length) return `Remote (${where})`;
  const codes = regions.map((r) => r.slice(3));
  return `Remote (${where}: ${codes.slice(0, 5).join(", ")}${codes.length > 5 ? ` +${codes.length - 5}` : ""})`;
}

function done(countries: Set<Country>, regions: string[], text: string): Verdict {
  const list = (["US", "CA"] as Country[]).filter((c) => countries.has(c));
  // A region outside the chosen countries means the list was misread: ignore it.
  const kept = [...new Set(regions)].filter((r) => countries.has(r.slice(0, 2) as Country)).sort();
  const zones = timeZonesIn(text);
  return { status: "remote", info: { countries: list, regions: kept, timeZones: zones.length ? zones : ["any"], label: remoteLabel(list, kept) } };
}

export function classifyRemote(job: RemoteInput): Verdict {
  const title = job.title ?? "";
  const desc = job.description ?? "";
  // "San Francisco, CA or Remote" is an office and a remote option, not a remote job limited to California.
  const places = job.locations.flatMap(splitPlaces);
  const remotePlaces = places.filter((p) => REMOTE_PLACE.test(p));
  const officePlaces = places.filter((p) => !REMOTE_PLACE.test(p));
  const titleRemote = /\bremote\b|\bwork from home\b/i.test(title);
  const descRemote = DESC_REMOTE.test(desc);

  if (DESC_NOT_REMOTE.test(desc) && !remotePlaces.length) return { status: "reject", reason: "not remote" };
  if (!job.remote && !remotePlaces.length && !titleRemote) {
    if (descRemote && !DESC_IN_OFFICE.test(desc) && !places.some((p) => HYBRID.test(p))) {
      // Remote only by its description ("This role is fully remote"): the places it lists are the countries.
    } else {
      return { status: "reject", reason: places.some((p) => HYBRID.test(p)) || DESC_IN_OFFICE.test(desc) ? "hybrid" : "not remote" };
    }
  }
  if (!remotePlaces.length && DESC_IN_OFFICE.test(desc)) return { status: "reject", reason: "hybrid" };

  const text = [title, ...places, desc].join("\n");
  const countries = new Set<Country>();
  const regions: string[] = [];
  let anywhere = false;
  let elsewhere = false;
  // "Remote - CA; Remote - Chicago; Remote - Houston": with only US places beside it, "CA" is California.
  const placeRegions = remotePlaces.flatMap((p) => remoteScope(p).regions);
  const caState = placeRegions.some((r) => r.startsWith("US-")) && !placeRegions.some((r) => r.startsWith("CA-")) && !remotePlaces.some((p) => CA_SCOPE.test(p));
  // Countries some place opens whole ("Remote - US" beside "Remote - NYC"): their states don't limit the job.
  const whole = new Set<string>();
  for (const p of remotePlaces) {
    const s = remoteScope(p, { caState });
    for (const c of s.countries) countries.add(c);
    if (!s.regions.length) for (const c of s.countries) whole.add(c);
    regions.push(...s.regions);
    anywhere ||= s.anywhere;
    elsewhere ||= s.elsewhere && !s.countries.size;
  }
  regions.splice(0, regions.length, ...regions.filter((r) => !whole.has(r.slice(0, 2))));
  // A remote job that lists offices (Lever's and Ashby's remote flag, or a description that says remote) is open in
  // those offices' countries. With a remote place named too, offices are just where the company sits.
  if (!countries.size && !remotePlaces.some((p) => remoteScope(p).countries.size || remoteScope(p).anywhere)) {
    for (const p of officePlaces) for (const c of officeCountries(p)) countries.add(c);
    if (!countries.size && officePlaces.some((p) => ELSEWHERE.test(p) || /\bindia\b/i.test(p))) elsewhere = true;
  }
  const descRegions = desc ? descriptionRegions(desc) : [];

  if (countries.size) {
    // "Remote - US" with a description limited to some states.
    if (!regions.length && descRegions.length) regions.push(...descRegions);
    return done(countries, regions, text);
  }
  if (TITLE_ELSEWHERE.test(title) && !TITLE_HERE.test(title)) return { status: "reject", reason: "remote outside US/Canada" };
  if (elsewhere) return { status: "reject", reason: "remote outside US/Canada" };

  // Nothing in the places: the title, then the description, says who can apply.
  if (TITLE_HERE.test(title)) {
    const s = remoteScope(title.replace(/\bus\b/g, "").replace(/\bUS\b/g, " US"));
    if (/\b(north america|americas|amer)\b/i.test(title)) ["US", "CA"].forEach((c) => countries.add(c as Country));
    for (const c of s.countries) countries.add(c);
    if (countries.size) return done(countries, [...s.regions, ...descRegions], text);
  }
  if (!desc) return { status: "maybe", reason: anywhere ? "remote worldwide, description not read yet" : "remote, country not named yet" };

  if (DESC_NA.test(desc)) ["US", "CA"].forEach((c) => countries.add(c as Country));
  if (DESC_US.test(desc)) countries.add("US");
  if (DESC_CA.test(desc)) countries.add("CA");
  for (const r of descRegions) countries.add(r.slice(0, 2) as Country);
  if (countries.size) return done(countries, descRegions, text);
  if (DESC_ELSEWHERE.test(desc)) return { status: "reject", reason: "remote outside US/Canada" };
  if (anywhere) {
    ["US", "CA"].forEach((c) => countries.add(c as Country));
    return done(countries, [], text);
  }
  // No country anywhere, but a pay range in dollars or North American working hours: a US job.
  if (parseSalary(job.salary ?? "") || salaryFromDescription(desc) || timeZonesIn(text).length) {
    countries.add("US");
    return done(countries, descRegions, text);
  }
  return { status: "reject", reason: "remote, country not stated" };
}
