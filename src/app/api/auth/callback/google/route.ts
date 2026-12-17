import { NextResponse, type NextRequest } from "next/server";
import { createSession, emailFromIdToken, googleConfigured, isAdminEmail, SESSION_COOKIE, STATE_COOKIE } from "@/lib/admin-auth";

// Google sends the browser back here. The code is swapped for an ID token, and an allowed, verified email gets a
// signed session cookie for the admin area.
export async function GET(req: NextRequest) {
  const fail = (error: string) => {
    const res = NextResponse.redirect(new URL(`/admin/signin?error=${error}`, req.url));
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth" });
    return res;
  };
  if (!googleConfigured()) return fail("setup");
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get(STATE_COOKIE)?.value) return fail("state");

  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${req.nextUrl.origin}/api/auth/callback/google`,
      grant_type: "authorization_code",
    }),
  })
    .then((r) => (r.ok ? (r.json() as Promise<{ id_token?: string }>) : null))
    .catch(() => null);
  const email = token?.id_token ? emailFromIdToken(token.id_token, process.env.GOOGLE_CLIENT_ID!) : null;
  if (!email) return fail("google");
  if (!isAdminEmail(email)) return fail("not-allowed");

  const session = createSession(email);
  const res = NextResponse.redirect(new URL("/admin", req.url));
  res.cookies.set(SESSION_COOKIE, session.value, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: session.maxAge });
  res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth" });
  return res;
}
