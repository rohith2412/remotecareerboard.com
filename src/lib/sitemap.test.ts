import { describe, expect, it } from "vitest";
import { MAX_LINKS, urlset } from "./sitemap";

describe("sitemap", () => {
  it("keeps the largest file under Vercel's 4.5 MB response limit", () => {
    // Job addresses average about 50 characters after /jobs/; 65 leaves room.
    const links = Array.from({ length: MAX_LINKS }, (_, i) => ({ url: `https://remotecareerboard.com/jobs/${String(i).padStart(65, "x")}`, lastModified: new Date() }));
    expect(Buffer.byteLength(urlset(links))).toBeLessThan(4_500_000);
  });
});
