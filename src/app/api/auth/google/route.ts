import { NextResponse, type NextRequest } from "next/server";
import { googleConfigured, newState, safeNext, STATE_COOKIE } from "@/lib/admin-auth";

// "Continue with Google": off to Google's account chooser, with a one-time state (and where to go after) to check
// on the way back.
export async function GET(req: NextRequest) {
  if (!googleConfigured()) return NextResponse.redirect(new URL("/login?error=google-off", req.url));
  const state = newState();
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${req.nextUrl.origin}/api/auth/callback/google`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, `${state}|${next}`, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/api/auth", maxAge: 600 });
  return res;
}
