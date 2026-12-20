import { describe, expect, it } from "vitest";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { indexingKey, notifyGoogle, perRun, signedAssertion } from "./google-indexing";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const key = { client_email: "bot@project.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString() };

describe("Google Indexing API", () => {
  it("reads the key pasted as JSON or base64, and ignores junk", () => {
    const json = JSON.stringify({ ...key, type: "service_account" });
    expect(indexingKey(json)?.client_email).toBe(key.client_email);
    expect(indexingKey(Buffer.from(json).toString("base64"))?.client_email).toBe(key.client_email);
    expect(indexingKey("")).toBeNull();
    expect(indexingKey("not a key")).toBeNull();
  });

  it("sends two a run unless told otherwise", () => {
    expect(perRun(undefined)).toBe(48);
    expect(perRun("5")).toBe(5);
    expect(perRun("999")).toBe(50);
  });

  it("signs a token request Google can verify", () => {
    const [head, claims, sig] = signedAssertion(key, Date.UTC(2026, 11, 17)).split(".");
    expect(JSON.parse(Buffer.from(claims, "base64url").toString())).toMatchObject({ iss: key.client_email, scope: "https://www.googleapis.com/auth/indexing" });
    expect(createVerify("RSA-SHA256").update(`${head}.${claims}`).verify(publicKey, Buffer.from(sig, "base64url"))).toBe(true);
  });

  it("asks Google to crawl the newest jobs, up to the limit, and stops when the allowance runs out", async () => {
    const sent: string[] = [];
    const fetcher = async (url: string, init: RequestInit) => {
      if (url.includes("oauth2")) return { ok: true, status: 200, json: async () => ({ access_token: "t" }) };
      const body = JSON.parse(String(init.body));
      if (sent.length === 1) return { ok: false, status: 429, json: async () => ({}) };
      sent.push(body.url);
      return { ok: true, status: 200, json: async () => ({}) };
    };
    expect(await notifyGoogle(["/jobs/a"], { key: null, fetcher, live: true })).toEqual({ sent: 0 });
    expect(await notifyGoogle(["/jobs/a"], { key, fetcher, live: false })).toEqual({ sent: 0 });
    expect(await notifyGoogle(["/jobs/a", "/jobs/b", "/jobs/c"], { key, fetcher, live: true, limit: 2 })).toEqual({ sent: 1, error: "Google Indexing API answered 429" });
    expect(sent[0]).toMatch(/\/jobs\/a$/);
  });
});
