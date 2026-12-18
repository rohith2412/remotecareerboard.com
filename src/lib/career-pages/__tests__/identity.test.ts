import { describe, expect, it } from "vitest";
import { fakeDeps, html } from "./fakes";
import { accountNamesCompany, boardAccount, domainMatchesName, guessDomain, guessDomains, nameSpecificEnough, pageNamesCompany, readIdentity, rootDomain, siteIconFrom } from "../identity";

describe("reading a company's website and logo from its job board", () => {
  it("takes Ashby's listed website and square logo", () => {
    const html = `<script>window.__appData = {"organization":{"name":"Abridge","publicWebsite":"https://www.abridge.com/","theme":{"logoWordmarkImageUrl":"https://app.ashbyhq.com/api/images/org-theme-wordmark/a.png","logoSquareImageUrl":"https://app.ashbyhq.com/api/images/org-theme-logo/b.png"}}}</script>`;
    expect(readIdentity("ashby", html, "https://jobs.ashbyhq.com/abridge", "Abridge")).toEqual({
      domain: "abridge.com",
      logo: "https://app.ashbyhq.com/api/images/org-theme-logo/b.png",
    });
  });

  it("uses the company's site when a Greenhouse board forwards there", () => {
    const html = `<img src="https://abacusinsights.com/assets/logo-abacus.svg" alt="Abacus Insights">`;
    expect(readIdentity("greenhouse", html, "https://careers.abacusinsights.com/open-roles", "Abacus Insights").domain).toBe("abacusinsights.com");
  });

  it("ignores a forward to a shared hiring site", () => {
    expect(readIdentity("greenhouse", "", "https://afs.site.com/careers", "Accenture").domain).toBe("");
  });

  it("takes the logo and the company's own link from a Greenhouse-hosted board", () => {
    const html = `
      <img src="https://recruiting.cdn.greenhouse.io/job_board_renderer/banners/1/original/Header.jpg" alt="Banner" class="banner"/>
      <a href="https://www.purestorage.com/company/careers/opportunities.html">Careers</a>
      <img src="https://recruiting.cdn.greenhouse.io/external_greenhouse_job_boards/logos/000/000/180/original/Pure.png?1771855316" alt="Logo" class=""/>
      <a href="https://www.greenhouse.com">Powered by Greenhouse</a>`;
    expect(readIdentity("greenhouse", html, "https://job-boards.greenhouse.io/purestorage", "Pure Storage")).toEqual({
      domain: "purestorage.com",
      logo: "https://recruiting.cdn.greenhouse.io/external_greenhouse_job_boards/logos/000/000/180/original/Pure.png?1771855316",
    });
  });

  it("takes Lever's header logo", () => {
    const html = `<a href="https://jobs.lever.co/achievers" class="main-header-logo"><img alt="Achievers logo" src="https://lever-client-logos.s3.us-west-2.amazonaws.com/98dc.png"></a>`;
    expect(readIdentity("lever", html, "https://jobs.lever.co/achievers", "Achievers")).toEqual({
      domain: "",
      logo: "https://lever-client-logos.s3.us-west-2.amazonaws.com/98dc.png",
    });
  });

  it("never takes another company's or a shared site as the company's own", () => {
    const html = `<a href="https://www.linkedin.com/company/acme">LinkedIn</a><a href="https://www.eeoc.gov/poster">EEO</a><a href="https://www.zebra.com">Partner</a>`;
    expect(readIdentity("greenhouse", html, "https://job-boards.greenhouse.io/acme", "Acme Robotics")).toEqual({ domain: "", logo: "" });
  });

  it("takes Workable's account website and logo", () => {
    const json = JSON.stringify({ name: "AMAX", logo: "https://workablehr.s3.amazonaws.com/uploads/account/logo/603369/logo", url: "https://www.amax.com/" });
    expect(readIdentity("workable", json, "https://apply.workable.com/api/v1/accounts/amax-1", "AMAX")).toEqual({
      domain: "amax.com",
      logo: "https://workablehr.s3.amazonaws.com/uploads/account/logo/603369/logo",
    });
    expect(readIdentity("workable", "Not Found", "https://apply.workable.com/api/v1/accounts/x", "X")).toEqual({ domain: "", logo: "" });
  });

  it("guesses addresses from the name, with and without words like AI or Inc", () => {
    expect(guessDomains("Kira Learning")).toEqual(["kiralearning.com", "kiralearning.ai", "kiralearning.io", "kiralearning.co"]);
    expect(guessDomains("Weekday AI")).toEqual(["weekdayai.com", "weekdayai.ai", "weekdayai.io", "weekdayai.co", "weekday.com", "weekday.ai", "weekday.io", "weekday.co"]);
  });

  it("doesn't guess for short one-word names that many companies share", () => {
    expect(nameSpecificEnough("Apex")).toBe(false);
    expect(nameSpecificEnough("NiCE")).toBe(false);
    expect(nameSpecificEnough("Scout AI")).toBe(false);
    expect(nameSpecificEnough("Amplify")).toBe(true);
    expect(nameSpecificEnough("Kira Learning")).toBe(true);
    expect(nameSpecificEnough("GoFundMe")).toBe(true);
  });

  it("keeps a guessed site only when its title names the company and it isn't parked", () => {
    expect(pageNamesCompany("<title>Kira Learning | AI-powered CS education</title>", "Kira Learning")).toBe(true);
    expect(pageNamesCompany('<meta property="og:site_name" content="Weekday">', "Weekday AI")).toBe(true);
    expect(pageNamesCompany("<title>kiralearning.com is for sale</title>", "Kira Learning")).toBe(false);
    expect(pageNamesCompany("<title>Welcome to nginx</title>", "Kira Learning")).toBe(false);
  });

  it("finds the registrable domain and matches it to the name", () => {
    expect(rootDomain("careers.acme.com")).toBe("acme.com");
    expect(rootDomain("www.jobs.acme.co.uk")).toBe("acme.co.uk");
    expect(domainMatchesName("lucidmotors.com", "Lucid Motors")).toBe(true);
    expect(domainMatchesName("weekday.works", "Weekday AI")).toBe(true);
    expect(domainMatchesName("basepowercompany.com", "Base Power")).toBe(true);
    expect(domainMatchesName("zebra.com", "Acme Robotics")).toBe(false);
  });
});

describe("siteIconFrom", () => {
  const page = "https://www.acme.com/";
  it("prefers the home-screen icon, made absolute", () => {
    const html = `<link rel="icon" href="/favicon.ico"><link rel="icon" type="image/png" sizes="32x32" href="/f32.png"><link rel="apple-touch-icon" sizes="180x180" href="/apple.png">`;
    expect(siteIconFrom(html, page)).toBe("https://www.acme.com/apple.png");
  });
  it("takes an SVG or large icon when there's no home-screen icon", () => {
    expect(siteIconFrom(`<link rel="icon" href="/f16.png" sizes="16x16"><link rel="icon" href="https://cdn.acme.com/logo.svg">`, page)).toBe("https://cdn.acme.com/logo.svg");
    expect(siteIconFrom(`<link href="/f192.png" sizes="192x192" rel="icon">`, page)).toBe("https://www.acme.com/f192.png");
    expect(siteIconFrom(`<link href="/brand/mark@3x.png" rel="icon" type="image/png">`, page)).toBe("https://www.acme.com/brand/mark@3x.png");
  });
  it("skips tiny favicons, mask icons, inline images and plain http", () => {
    expect(siteIconFrom(`<link rel="shortcut icon" href="/favicon.ico"><link rel="icon" sizes="32x32" href="/f.png">`, page)).toBe("");
    expect(siteIconFrom(`<link rel="mask-icon" href="/mask.svg"><link rel="icon" href="data:image/svg+xml,abc">`, page)).toBe("");
    expect(siteIconFrom(`<link rel="apple-touch-icon" href="http://acme.com/a.png">`, page)).toBe("");
  });

  it("reads the company's job-board account name", () => {
    expect(boardAccount("workday", "amgen.wd1/careers")).toBe("amgen");
    expect(boardAccount("greenhouse", "guidepointsecurity")).toBe("guidepointsecurity");
    expect(boardAccount("greenhouse", "wurljobs")).toBe("wurl");
    expect(boardAccount("workable", "utilisave-llc-1")).toBe("utilisave");
    expect(boardAccount("lever", undefined)).toBe("");
  });

  it("trusts a short name only when its board account is the same name", () => {
    expect(accountNamesCompany("amgen", "Amgen")).toBe(true);
    expect(accountNamesCompany("guidepointsecurity", "GuidePoint Security")).toBe(true);
    expect(accountNamesCompany("veeva", "Veeva Systems")).toBe(true);
    expect(accountNamesCompany("icf", "ICF International")).toBe(true);
    expect(accountNamesCompany("allstate", "Allstate Insurance Company")).toBe(true);
    expect(accountNamesCompany("solutions", "Cadence Solutions")).toBe(false);
    expect(accountNamesCompany("ab", "AB")).toBe(false);
  });

  it("guesses a short name's website from its board account, and still checks the page", async () => {
    const { deps, calls } = fakeDeps({
      "https://amgen.com/": () => html("<title>Amgen | Biotechnology</title>"),
      "https://amgen.com": () => html("<title>Amgen | Biotechnology</title>"),
    });
    expect(await guessDomain("Amgen", deps, "amgen")).toBe("amgen.com");
    // Without the board account, a short name isn't guessed at all.
    calls.length = 0;
    expect(await guessDomain("Amgen", deps, "")).toBe("");
    expect(calls).toHaveLength(0);
    // The account's site has to name the company.
    const other = fakeDeps({ "https://wex.com/": () => html("<title>Domain for sale</title>"), "https://wex.com": () => html("<title>Domain for sale</title>") });
    expect(await guessDomain("WEX", other.deps, "wex")).toBe("");
  });

  it("tries the board account as the board has it first (wexinc.com before wex.com)", async () => {
    const { deps, calls } = fakeDeps({ "https://wexinc.com/": () => html("<title>WEX | Payments</title>"), "https://wexinc.com": () => html("<title>WEX | Payments</title>") });
    expect(boardAccount("workday", "wexinc.wd5/WEXInc", { raw: true })).toBe("wexinc");
    expect(await guessDomain("Wex", deps, "wex", "wexinc")).toBe("wexinc.com");
    expect(calls.some((c) => c.url.includes("wex.com"))).toBe(false);
  });

  it("accepts the account's site naming the company by the account's word, and tries a look-alike account", async () => {
    const icf = fakeDeps({ "https://icf.com/": () => html("<title>ICF: Strategic Solutions | ICF</title>"), "https://icf.com": () => html("<title>ICF: Strategic Solutions | ICF</title>") });
    expect(await guessDomain("ICF International", icf.deps, "icf", "icf")).toBe("icf.com");
    const title = "<title>Ensemble Health Partners | Revenue Cycle</title>";
    const ens = fakeDeps({ "https://ensemblehp.com/": () => html(title), "https://ensemblehp.com": () => html(title) });
    expect(await guessDomain("Ensemble Health Partners", ens.deps, "ensemblehp", "ensemblehp")).toBe("ensemblehp.com");
  });

  it("keeps the board account's address when the site turns robots away", async () => {
    const { deps } = fakeDeps({ "https://veeva.com/": () => html("denied", { status: 403 }), "https://veeva.com": () => html("denied", { status: 403 }) });
    expect(await guessDomain("Veeva Systems", deps, "veeva")).toBe("veeva.com");
  });
});
