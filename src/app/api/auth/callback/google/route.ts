import { NextResponse, type NextRequest } from "next/server";
import { signedIn, User } from "@/lib/accounts";
import { claimsFromIdToken, googleConfigured, safeNext, STATE_COOKIE } from "@/lib/admin-auth";
import { connectDB } from "@/lib/mongodb";

// Google sends the browser back here. The code is swapped for an ID token; the verified email is signed in,
// creating the account on first visit.
export async function GET(req: NextRequest) {
  const fail = (error: string) => {
    const res = NextResponse.redirect(new URL(`/login?error=${error}`, req.url));
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth" });
    return res;
  };
  if (!googleConfigured()) return fail("google-off");
  const [expected, nextRaw] = (req.cookies.get(STATE_COOKIE)?.value ?? "").split("|");
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || !expected || state !== expected) return fail("state");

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
  const claims = token?.id_token ? claimsFromIdToken(token.id_token, process.env.GOOGLE_CLIENT_ID!) : null;
  if (!claims) return fail("google");

  await connectDB();
  const user = await User.findOneAndUpdate(
    { email: claims.email },
    { $set: { googleId: claims.sub, picture: claims.picture ?? "", lastLoginAt: new Date() }, $setOnInsert: { email: claims.email, name: claims.name } },
    { upsert: true, new: true },
  );
  const res = signedIn(req, { uid: String(user!._id), email: claims.email, name: user!.name || claims.name, via: "google", ...(claims.picture ? { picture: claims.picture } : {}) }, safeNext(nextRaw));
  res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth" });
  return res;
}
