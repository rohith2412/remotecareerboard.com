import { describe, expect, it } from "vitest";
import { INDEXNOW_KEY, indexNowEnabled, pingIndexNow } from "./indexnow";
import { readFileSync } from "node:fs";

describe("IndexNow", () => {
  it("serves its key where the engines look for it", () => {
    expect(readFileSync(`public/${INDEXNOW_KEY}.txt`, "utf8").trim()).toBe(INDEXNOW_KEY);
  });

  it("only pings from the live site", () => {
    expect(indexNowEnabled({})).toBe(false);
    expect(indexNowEnabled({ VERCEL_ENV: "preview" })).toBe(false);
  });

  it("sends unique site addresses in batches, and nothing when off", async () => {
    const calls: { url: string; body: { host: string; key: string; urlList: string[] } }[] = [];
    const fetcher = async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return { ok: true, status: 202 };
    };
    expect(await pingIndexNow(["/jobs/a"], { fetcher, enabled: false })).toEqual({ sent: 0 });
    expect(calls).toHaveLength(0);

    const paths = Array.from({ length: 12_000 }, (_, i) => `/jobs/j${i}`);
    expect(await pingIndexNow([...paths, "/jobs/j1", "not-a-path"], { fetcher, enabled: true })).toEqual({ sent: 12_000 });
    expect(calls.map((c) => c.body.urlList.length)).toEqual([10_000, 2_000]);
    expect(calls[0].body.key).toBe(INDEXNOW_KEY);
    expect(calls[0].body.urlList[0]).toMatch(/\/jobs\/j0$/);
  });

  it("reports a refusal instead of throwing", async () => {
    const fetcher = async () => ({ ok: false, status: 403 });
    expect(await pingIndexNow(["/jobs/a"], { fetcher, enabled: true })).toEqual({ sent: 0, error: "IndexNow answered 403" });
  });
});
