import { NextResponse, type NextRequest } from "next/server";
import { clientIp } from "@/lib/blocked-ips";
import { adminEmails, createSession, noteFailedAttempt, passwordLoginEnabled, passwordMatches, SESSION_COOKIE, tooManyAttempts } from "@/lib/admin-auth";

// The /login password form, used only until Google sign-in is set up.
export async function POST(req: NextRequest) {
  const back = (error: string) => NextResponse.redirect(new URL(`/login?error=${error}`, req.url), 303);
  if (!passwordLoginEnabled()) return back("setup");
  const ip = clientIp(req.headers) ?? "unknown";
  if (tooManyAttempts(ip)) return back("slow-down");
  const form = await req.formData();
  if (!passwordMatches(String(form.get("password") ?? ""))) {
    noteFailedAttempt(ip);
    return back("password");
  }
  const session = createSession(adminEmails()[0]);
  const res = NextResponse.redirect(new URL("/admin", req.url), 303);
  res.cookies.set(SESSION_COOKIE, session.value, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: session.maxAge });
  return res;
}
