// Account actions shared by the sign-in routes.
import { NextResponse, type NextRequest } from "next/server";
import { connectDB } from "./mongodb";
import { cookieOptions, createSession, isAdmin, SESSION_COOKIE, type Session } from "./admin-auth";
import { User } from "@/models/User";

// Signs the browser in and sends it on: to `next`, or the admin panel for the admin.
export function signedIn(req: NextRequest, s: Session, next: string) {
  const session = createSession(s);
  const to = next === "/" && isAdmin(s) ? "/admin" : next;
  const res = NextResponse.redirect(new URL(to, req.url), 303);
  res.cookies.set(SESSION_COOKIE, session.value, cookieOptions(req.nextUrl.protocol === "https:", session.maxAge));
  return res;
}

export function backTo(req: NextRequest, page: "/login" | "/signup", error: string, extra: Record<string, string> = {}) {
  const q = new URLSearchParams({ error, ...extra });
  return NextResponse.redirect(new URL(`${page}?${q}`, req.url), 303);
}

export async function findUser(email: string) {
  await connectDB();
  return User.findOne({ email: email.toLowerCase() });
}

export { User };
