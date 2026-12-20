// Google's Indexing API, which Google offers for job posting pages: it asks Google to crawl a new job page within
// minutes instead of waiting for the sitemap. Off until GOOGLE_INDEXING_KEY is set in Vercel: the JSON key of a
// Google Cloud service account (with the Indexing API turned on) that is an Owner of the site in Search Console.
// The key may be pasted as is or base64-encoded.
// Google allows 200 notices a day by default, so each run sends only the few newest jobs (2 a run × 96 runs).
import { createSign } from "node:crypto";
import { SITE_DOMAIN, SITE_URL } from "./site";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const PUBLISH_URL = "https://indexing.googleapis.com/v3/urlNotifications:publish";
const SCOPE = "https://www.googleapis.com/auth/indexing";

type Key = { client_email: string; private_key: string };
type Fetcher = (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export function indexingKey(raw = process.env.GOOGLE_INDEXING_KEY): Key | null {
  if (!raw?.trim()) return null;
  try {
    const text = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const key = JSON.parse(text) as Partial<Key>;
    return key.client_email && key.private_key ? { client_email: key.client_email, private_key: key.private_key } : null;
  } catch {
    return null;
  }
}

export function perRun(raw = process.env.GOOGLE_INDEXING_PER_RUN): number {
  const n = Number(raw);
  // 48 a run, four runs a day (the daily batch): 192 of Google's 200 a day.
  return Number.isFinite(n) && n >= 0 ? Math.min(50, Math.floor(n)) : 48;
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

// A signed request for an access token (Google's service-account flow, RS256), valid for an hour.
export function signedAssertion(key: Key, now = Date.now()): string {
  const iat = Math.floor(now / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + 3600 }));
  const signature = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(key.private_key);
  return `${head}.${claims}.${b64url(signature)}`;
}

// Tells Google about new job pages (paths like /jobs/some-job), newest first, at most perRun() of them.
export async function notifyGoogle(
  paths: string[],
  { key = indexingKey(), fetcher = fetch as Fetcher, limit = perRun(), live = process.env.VERCEL_ENV === "production" && SITE_URL === `https://${SITE_DOMAIN}` }: { key?: Key | null; fetcher?: Fetcher; limit?: number; live?: boolean } = {},
): Promise<{ sent: number; error?: string }> {
  const urls = [...new Set(paths)].filter((p) => p.startsWith("/")).slice(0, limit).map((p) => `${SITE_URL}${p}`);
  if (!key || !live || !urls.length) return { sent: 0 };
  try {
    const tokenRes = await fetcher(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: signedAssertion(key) }).toString(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenRes.ok) return { sent: 0, error: `Google sign-in answered ${tokenRes.status}` };
    const { access_token } = (await tokenRes.json()) as { access_token?: string };
    if (!access_token) return { sent: 0, error: "Google sign-in gave no token" };
    let sent = 0;
    for (const url of urls) {
      const res = await fetcher(PUBLISH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${access_token}` },
        body: JSON.stringify({ url, type: "URL_UPDATED" }),
        signal: AbortSignal.timeout(10_000),
      });
      // 429: today's allowance is used up; the sitemap still covers the rest.
      if (!res.ok) return { sent, error: `Google Indexing API answered ${res.status}` };
      sent++;
    }
    return { sent };
  } catch (e) {
    return { sent: 0, error: `Google Indexing API: ${e instanceof Error ? e.message : String(e)}` };
  }
}
