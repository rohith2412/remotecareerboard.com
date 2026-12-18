import { describe, expect, it } from "vitest";
import { fitTitle } from "./site";

describe("fitTitle", () => {
  it("adds the site name when there's room", () => {
    expect(fitTitle("Remote Jobs in Canada: 592 Open")).toBe("Remote Jobs in Canada: 592 Open");
  });
  it("drops the site name before dropping detail", () => {
    expect(fitTitle("A very long job title that is far too long – Remote (US & Canada) at Acme", "Remote Senior UX Designer, Marketing at GitLab", "Short")).toEqual({ absolute: "Remote Senior UX Designer, Marketing at GitLab" });
  });
  it("falls back to the shortest wording", () => {
    const long = "x".repeat(70);
    expect(fitTitle(long, `${long}yy`)).toEqual({ absolute: long });
  });
});
