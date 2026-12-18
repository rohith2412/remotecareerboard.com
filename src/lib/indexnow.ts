// IndexNow: tells Bing (which also feeds DuckDuckGo, Yahoo and ChatGPT search), Yandex, Naver and Seznam which
// pages were added or removed, so new jobs show up in their results within minutes and closed ones drop out. One
// request reaches them all. Google doesn't take part; it finds changes through the sitemap.
// The key is public by design: the engines check that the site serves it at /<key>.txt (public/), which proves
// the pings come from the site's owner.
import { SITE_DOMAIN, SITE_URL } from "./site";

export const INDEXNOW_KEY = "2cb6148884c480d4cf7ce333684984c2";
const ENDPOINT = "https://api.indexnow.org/indexnow";
// The most addresses one request may carry.
const PER_REQUEST = 10_000;

type Fetcher = (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number }>;

// Only the live site pings, never a laptop or a preview: the engines would see addresses that aren't the site's.
export function indexNowEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === "production" && env.INDEXNOW !== "0" && SITE_URL === `https://${SITE_DOMAIN}`;
}

// Sends the site's paths (like /jobs/some-job); returns how many were accepted, and any error.
export async function pingIndexNow(
  paths: string[],
  { fetcher = fetch as Fetcher, enabled = indexNowEnabled() }: { fetcher?: Fetcher; enabled?: boolean } = {},
): Promise<{ sent: number; error?: string }> {
  const urls = [...new Set(paths)].filter((p) => p.startsWith("/")).map((p) => `${SITE_URL}${p}`);
  if (!enabled || !urls.length) return { sent: 0 };
  let sent = 0;
  for (let i = 0; i < urls.length; i += PER_REQUEST) {
    const urlList = urls.slice(i, i + PER_REQUEST);
    try {
      const res = await fetcher(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ host: SITE_DOMAIN, key: INDEXNOW_KEY, keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList }),
        signal: AbortSignal.timeout(10_000),
      });
      // 200 and 202 both mean accepted.
      if (!res.ok) return { sent, error: `IndexNow answered ${res.status}` };
      sent += urlList.length;
    } catch (e) {
      return { sent, error: `IndexNow: ${e instanceof Error ? e.message : String(e)}` };
    }
  }
  return { sent };
}
