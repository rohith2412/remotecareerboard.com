import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { isAdmin, isAdminPath, readSession, SESSION_COOKIE } from "@/lib/admin-auth";
import { clientIp } from "@/lib/blocked-ips";
import { firewallMode, inspect, TOO_MANY_PAGES, worthLogging } from "@/lib/firewall";
import { currentRules, refreshRules } from "@/lib/firewall/admin-rules";
import { neighbourhood } from "@/lib/firewall/ip";
import { firewallKey, KEY_HEADER, reportingEnabled } from "@/lib/firewall/key";
import { crawlerName, recordBlock, recordRequest, takeReport, type Report } from "@/lib/firewall/report";

// Sends what the firewall saw to the site's API, which saves it for the admin panel's Firewall tab.
async function sendReport(url: string, key: string, report: Report) {
  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", [KEY_HEADER]: key },
      body: JSON.stringify(report),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    if (worthLogging("report-failed")) console.warn("[firewall] couldn't save the report:", e instanceof Error ? e.message : e);
  }
}

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

const SLOW_DOWN = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Slow down a little | Remote Career Board</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f8fafc;color:#0f172a;font:16px/1.5 system-ui,-apple-system,sans-serif}
main{max-width:420px;margin:24px;padding:32px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;text-align:center}
h1{font-size:20px;margin:0 0 8px}p{margin:0 0 20px;color:#475569}a{display:inline-block;padding:10px 18px;border-radius:8px;background:#1e90ff;color:#fff;font-weight:700;text-decoration:none}</style>
</head><body><main><h1>That was a lot of pages very fast</h1><p>To keep scrapers out, we pause an address that opens pages faster than people usually do. Try again in about ten minutes.</p><a href="/jobs">Try again</a></main></body></html>`;

function adminGate(request: NextRequest): NextResponse | null {
  const path = request.nextUrl.pathname;
  if (!isAdminPath(path)) return null;
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (isAdmin(session)) return null;
  if (path.startsWith("/api/")) return NextResponse.json({ error: "Admins only" }, { status: 401, headers: NO_STORE });
  // Signed in but not the admin: back home. Not signed in: log in first.
  if (session) return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(path)}`, request.url));
}

// Runs before every page and API route: the firewall (src/lib/firewall) refuses scrapers before any work is
// done for them, and keeps a record of what it refused for the admin panel.
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  // The admin area checks who's asking before anything else (src/lib/admin-auth.ts).
  const shut = adminGate(request);
  if (shut) return shut;
  const mode = firewallMode();
  if (mode === "off") return NextResponse.next();

  const h = request.headers;
  const path = request.nextUrl.pathname;
  const now = Date.now();
  const key = reportingEnabled() ? firewallKey() : null;
  const origin = request.nextUrl.origin;
  if (key) {
    // The admin panel's rules, refreshed in the background about once a minute.
    const refreshing = refreshRules(`${origin}/api/firewall/rules`, { [KEY_HEADER]: key }, now);
    if (refreshing) event.waitUntil(refreshing);
  }

  const ip = clientIp(h);
  // Never in the way of a signed-in admin, or of this machine when the site runs locally (not on Vercel).
  if (isAdmin(readSession(request.cookies.get(SESSION_COOKIE)?.value))) return NextResponse.next();
  if (!process.env.VERCEL && /^(127\.|::1$|::ffff:127\.|localhost$)/.test(ip)) return NextResponse.next();
  const country = h.get("x-vercel-ip-country") ?? "";
  const userAgent = h.get("user-agent") ?? "";
  const reason = await inspect({
    path,
    ip,
    // Set by Vercel from the visitor's address; absent when running locally.
    country,
    userAgent,
    secFetchMode: h.get("sec-fetch-mode") ?? "",
    secChUa: h.get("sec-ch-ua") ?? "",
    acceptLanguage: h.get("accept-language") ?? "",
    // The site's own navigation and prefetching send these headers; a full page load doesn't.
    // Nor do the pages Chrome and others preload when you point at a link (Sec-Purpose: prefetch or prerender).
    isPageLoad:
      request.method === "GET" && !path.startsWith("/api/") && !h.has("rsc") && !h.has("next-router-prefetch") && !h.has("sec-purpose") && !h.has("purpose"),
    rules: currentRules(),
    now,
  });

  if (key && !path.startsWith("/api/firewall/")) {
    recordRequest(now, reason ? null : crawlerName(userAgent));
    if (reason) recordBlock({ reason, ip, area: neighbourhood(ip), country, userAgent, path }, now);
    const report = takeReport(now);
    if (report) event.waitUntil(sendReport(`${origin}/api/firewall/report`, key, report));
  }

  if (!reason) return NextResponse.next();
  if (worthLogging(`${neighbourhood(ip)}|${reason}`)) {
    console.warn(`[firewall] ${mode === "log" ? "would refuse" : "refused"} (${reason}) ${ip || "?"} ${country} ${path} ${userAgent.slice(0, 120)}`);
  }
  if (mode === "log") return NextResponse.next();
  // Someone who opened pages very fast gets a short pause with a page that says so, not a bare refusal.
  if (reason === TOO_MANY_PAGES || reason === `banned: ${TOO_MANY_PAGES}`) {
    return new NextResponse(SLOW_DOWN, {
      status: 429,
      headers: { ...NO_STORE, "Content-Type": "text/html; charset=utf-8", "Retry-After": "600", "X-Blocked": reason },
    });
  }
  return new NextResponse("Forbidden", {
    status: 403,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Blocked": reason },
  });
}

export const config = {
  // Everything except build files, images and other static files.
  matcher: ["/((?!_next/static|_next/image|_vercel/|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|woff2?|txt|xml|js|css|map|webmanifest)$).*)"],
};
