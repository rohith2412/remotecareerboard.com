import { NextResponse, type NextRequest } from "next/server";
import { googleConfigured, newState, STATE_COOKIE } from "@/lib/admin-auth";

// "Sign in with Google": off to Google's account chooser, with a one-time state to check on the way back.
export async function GET(req: NextRequest) {
  if (!googleConfigured()) return NextResponse.redirect(new URL("/admin/signin?error=setup", req.url));
  const state = newState();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${req.nextUrl.origin}/api/auth/callback/google`,
    response_type: "code",
    scope: "openid email",
    state,
    prompt: "select_account",
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/api/auth", maxAge: 600 });
  return res;
}
