import { describe, expect, it } from "vitest";
import { annualMin, classifyRemote, descriptionRegions, parseSalary, regionsIn, remoteScope, salaryFromDescription, timeZonesIn, type RemoteInput } from "./remote";

const job = (v: Partial<RemoteInput>): RemoteInput => ({ title: "Software Engineer", locations: [], remote: false, ...v });
const verdict = (v: Partial<RemoteInput>) => classifyRemote(job(v));
const info = (v: Partial<RemoteInput>) => {
  const r = verdict(v);
  if (r.status !== "remote") throw new Error(`expected remote, got ${r.status}: ${r.reason}`);
  return r.info;
};

describe("remote places", () => {
  it("reads which country a remote place is open to", () => {
    for (const [place, countries] of [
      ["Remote - US", ["US"]],
      ["US Remote", ["US"]],
      ["Remote, United States", ["US"]],
      ["Remote (USA)", ["US"]],
      ["United States (Remote)", ["US"]],
      ["Remote - Canada", ["CA"]],
      ["Canada - Remote", ["CA"]],
      ["Remote (CA)", ["CA"]],
      ["Remote - North America", ["US", "CA"]],
      ["Remote, Americas", ["US", "CA"]],
      ["Remote (US or Canada)", ["US", "CA"]],
      ["Remote - Texas", ["US"]],
      ["Remote - Toronto, ON", ["CA"]],
    ] as const) {
      expect(info({ locations: [place] }).countries, place).toEqual(countries);
    }
  });

  it("drops remote jobs limited to other countries", () => {
    for (const place of ["Remote - UK", "Remote, EMEA", "Remote (Germany)", "LATAM - Remote", "Remote - India", "Remote, Europe", "Remote - APAC"]) {
      expect(verdict({ locations: [place] }).status, place).toBe("reject");
    }
  });

  it("keeps a job open in the US even when other countries are named too", () => {
    expect(info({ locations: ["Remote - UK", "Remote - US"] }).countries).toEqual(["US"]);
    expect(info({ locations: ["Remote - US, UK, Germany"] }).countries).toEqual(["US"]);
  });

  it("drops on-site and hybrid jobs", () => {
    expect(verdict({ locations: ["San Francisco, CA"] })).toEqual({ status: "reject", reason: "not remote" });
    expect(verdict({ locations: ["Hybrid - Toronto, ON"] })).toEqual({ status: "reject", reason: "hybrid" });
    expect(verdict({ locations: ["New York, NY"], description: "This is a hybrid role: 3 days a week in the office." }).status).toBe("reject");
    expect(verdict({ locations: ["New York, NY"], remote: true, description: "You'll work three days a week in our office." }).status).toBe("reject");
  });

  it("keeps a remote option next to an office", () => {
    const r = info({ locations: ["San Francisco, CA or Remote (US)"] });
    expect(r.countries).toEqual(["US"]);
    expect(r.regions).toEqual([]);
  });

  it("takes the office's country when the board flags the job remote", () => {
    expect(info({ locations: ["New York, NY"], remote: true }).countries).toEqual(["US"]);
    expect(info({ locations: ["Vancouver, BC"], remote: true }).countries).toEqual(["CA"]);
    expect(verdict({ locations: ["London, UK"], remote: true }).status).toBe("reject");
  });

  it("reads states and provinces a remote job is limited to", () => {
    expect(info({ locations: ["Remote - Texas"] }).regions).toEqual(["US-TX"]);
    expect(info({ locations: ["Remote (US: NY, NJ, CT)"] }).regions).toEqual(["US-CT", "US-NJ", "US-NY"]);
    expect(info({ locations: ["Remote - CA, OR, WA"] }).regions).toEqual(["US-CA", "US-OR", "US-WA"]);
    expect(info({ locations: ["Remote - Ontario"] }).regions).toEqual(["CA-ON"]);
    expect(info({ locations: ["Remote - US"], description: "We can hire in the following states: Arizona, Colorado, Florida and Texas." }).regions).toEqual(["US-AZ", "US-CO", "US-FL", "US-TX"]);
    expect(info({ locations: ["Remote - US"] }).label).toBe("Remote (US)");
    expect(info({ locations: ["Remote - North America"] }).label).toBe("Remote (US & Canada)");
    expect(info({ locations: ["Remote - Texas"] }).label).toBe("Remote (US: TX)");
  });

  it("tells California from Canada", () => {
    expect(regionsIn("San Francisco, CA")).toEqual(["US-CA"]);
    expect(regionsIn("- CA")).toEqual(["CA"]);
    expect(remoteScope("Remote - CA").countries.has("CA")).toBe(true);
  });
});

describe("a bare remote", () => {
  it("waits for the description", () => {
    expect(verdict({ locations: ["Remote"] }).status).toBe("maybe");
    expect(verdict({ remote: true }).status).toBe("maybe");
  });

  it("is kept when the description says the US or Canada", () => {
    expect(info({ locations: ["Remote"], description: "You must be based in the United States." }).countries).toEqual(["US"]);
    expect(info({ locations: ["Remote"], description: "Open to candidates in Canada." }).countries).toEqual(["CA"]);
    expect(info({ locations: ["Remote"], description: "We hire anywhere in the US or Canada." }).countries).toEqual(["US", "CA"]);
    expect(info({ locations: ["Remote"], description: "The base salary range for this role is $120,000 - $150,000." }).countries).toEqual(["US"]);
  });

  it("is dropped when the description names elsewhere or nowhere", () => {
    expect(verdict({ locations: ["Remote"], description: "Candidates must be located in Europe." }).status).toBe("reject");
    expect(verdict({ locations: ["Remote"], description: "Join our team and build great things." })).toEqual({ status: "reject", reason: "remote, country not stated" });
  });

  it("reads the title", () => {
    expect(info({ title: "Account Executive - Remote US", locations: ["Remote"] }).countries).toEqual(["US"]);
    expect(info({ title: "Support Engineer (North America)", locations: ["Remote"] }).countries).toEqual(["US", "CA"]);
    expect(verdict({ title: "Account Executive - DACH", locations: ["Remote"] }).status).toBe("reject");
  });

  it("opens a worldwide job to both countries once the description doesn't limit it", () => {
    expect(verdict({ locations: ["Remote - Anywhere"] }).status).toBe("maybe");
    expect(info({ locations: ["Remote - Anywhere"], description: "We're a fully distributed team." }).countries).toEqual(["US", "CA"]);
    expect(verdict({ locations: ["Remote - Worldwide"], description: "You must reside in the EU." }).status).toBe("reject");
  });

  it("can be remote by its description alone", () => {
    expect(info({ locations: ["United States"], description: "This role is fully remote." }).countries).toEqual(["US"]);
  });
});

describe("time zones", () => {
  it("reads zones from words, abbreviations and UTC offsets", () => {
    expect(timeZonesIn("Must work EST hours")).toEqual(["ET"]);
    expect(timeZonesIn("Overlap with Pacific time required")).toEqual(["PT"]);
    expect(timeZonesIn("Available 9am-5pm ET")).toEqual(["ET"]);
    expect(timeZonesIn("Work in ET/PT")).toEqual(["PT", "ET"]);
    expect(timeZonesIn("UTC-5 to UTC-8")).toEqual(["PT", "MT", "CT", "ET"]);
    expect(timeZonesIn("GMT-7")).toEqual(["MT"]);
    expect(timeZonesIn("Must work in North American time zones")).toEqual(["PT", "MT", "CT", "ET"]);
    expect(timeZonesIn("Asia Pacific region, central office")).toEqual([]);
    expect(timeZonesIn("Hartford, CT")).toEqual([]);
  });

  it("stores any when none is named", () => {
    expect(info({ locations: ["Remote - US"] }).timeZones).toEqual(["any"]);
    expect(info({ locations: ["Remote - US (PST)"] }).timeZones).toEqual(["PT"]);
  });
});

describe("pay", () => {
  it("reads ranges", () => {
    expect(parseSalary("$120,000–$150,000 per year")).toEqual({ min: 120000, max: 150000, currency: "USD", unit: "YEAR" });
    expect(parseSalary("$150K – $200K • Offers Equity")).toEqual({ min: 150000, max: 200000, currency: "USD", unit: "YEAR" });
    expect(parseSalary("CA$90,000 - CA$110,000")).toEqual({ min: 90000, max: 110000, currency: "CAD", unit: "YEAR" });
    expect(parseSalary("$45 - $60 per hour")).toEqual({ min: 45, max: 60, currency: "USD", unit: "HOUR" });
    expect(parseSalary("Founded 2010 - 2020")).toBeNull();
    expect(annualMin(parseSalary("$45 - $60 per hour"))).toBe(93600);
  });

  it("finds the range a description states", () => {
    expect(salaryFromDescription("We have 400 people. The base pay range for this role is $140,000 to $175,000 USD.")).toMatchObject({ min: 140000, max: 175000 });
    expect(salaryFromDescription("Pay: none listed. We were founded in 2015.")).toBeNull();
  });
});

describe("description regions", () => {
  it("reads lists and residency rules", () => {
    expect(descriptionRegions("Must reside in Texas or Oklahoma.")).toEqual(["US-TX", "US-OK"]);
    expect(descriptionRegions("Eligible states: AZ, CO, FL, GA, NC, TX")).toEqual(["US-AZ", "US-CO", "US-FL", "US-GA", "US-NC", "US-TX"]);
    expect(descriptionRegions("We are a remote company.")).toEqual([]);
  });

  it("maps metro areas to states and provinces, and reads a bare CA beside US cities as California", () => {
    const at = (...locations: string[]) => classifyRemote({ title: "Engineer", locations, remote: true, description: "Remote." });
    expect(at("Remote - CA", "Remote - Chicago", "Remote - Houston")).toMatchObject({ status: "remote", info: { countries: ["US"], regions: ["US-CA", "US-IL", "US-TX"] } });
    expect(at("Remote - Toronto")).toMatchObject({ info: { countries: ["CA"], regions: ["CA-ON"], label: "Remote (Canada: ON)" } });
    expect(at("Remote - CA")).toMatchObject({ info: { countries: ["CA"], regions: [] } });
    expect(at("Remote - DC", "Remote - NYC", "Remote - SF Bay Area")).toMatchObject({ info: { countries: ["US"], regions: ["US-CA", "US-DC", "US-NY"] } });
  });

  it("drops state limits when another place opens the whole country", () => {
    const at = (...locations: string[]) => classifyRemote({ title: "Engineer", locations, remote: true, description: "Remote." });
    expect(at("Remote - NYC", "Remote - US")).toMatchObject({ info: { countries: ["US"], regions: [], label: "Remote (US)" } });
    expect(at("Remote - Calgary", "Remote - Canada", "Remote - Montreal")).toMatchObject({ info: { countries: ["CA"], regions: [] } });
    expect(at("Texas Remote", "Remote - Canada")).toMatchObject({ info: { countries: ["US", "CA"], regions: ["US-TX"] } });
  });
});
