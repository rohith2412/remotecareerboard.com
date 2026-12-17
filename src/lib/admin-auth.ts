// Who may open the admin area (/admin and /api/admin).
//
// Everyone signs in on /login, which sets a signed session cookie (AUTH_SECRET) naming an email in ADMIN_EMAILS.
// With Google set up (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET), that's the only way in: /api/auth/google sends
// you to Google and /api/auth/callback/google checks who came back. Until then, /login asks for ADMIN_PASSWORD
// and signs you in as the first email in ADMIN_EMAILS. Without AUTH_SECRET the admin area stays shut.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "admin_session";
export const STATE_COOKIE = "oauth_state";
const SESSION_DAYS = 7;

export function isAdminPath(path: string) {
  return path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/");
}

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.AUTH_SECRET);
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(/[\s,]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string) {
  return adminEmails().includes(email.trim().toLowerCase());
}

const b64url = (buf: Buffer) => buf.toString("base64url");
const sign = (data: string) => b64url(createHmac("sha256", process.env.AUTH_SECRET ?? "").update(data).digest());

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// "<payload>.<signature>", the payload holding the email and when the session ends.
export function createSession(email: string, now = Date.now()) {
  const payload = b64url(Buffer.from(JSON.stringify({ email: email.toLowerCase(), exp: now + SESSION_DAYS * 86_400_000 })));
  return { value: `${payload}.${sign(payload)}`, maxAge: SESSION_DAYS * 86_400 };
}

// The signed-in admin's email, or null. The email must still be on the list: removing it signs them out.
export function readSession(value: string | undefined, now = Date.now()): string | null {
  if (!value || !process.env.AUTH_SECRET) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    const { email, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { email: string; exp: number };
    return typeof email === "string" && exp > now && isAdminEmail(email) ? email : null;
  } catch {
    return null;
  }
}

export function newState() {
  return b64url(randomBytes(24));
}

// The password sign-in, offered only while Google isn't set up.
export function passwordLoginEnabled() {
  return !googleConfigured() && Boolean(process.env.ADMIN_PASSWORD && process.env.AUTH_SECRET && adminEmails().length);
}

export function passwordMatches(given: string) {
  const password = process.env.ADMIN_PASSWORD;
  return Boolean(password) && safeEqual(given, password!);
}

// A few wrong passwords from one address in a minute, and it waits (per server instance; the firewall also limits).
const attempts = new Map<string, { n: number; since: number }>();
export function tooManyAttempts(ip: string, now = Date.now()) {
  const a = attempts.get(ip);
  return Boolean(a && now - a.since < 60_000 && a.n >= 5);
}
export function noteFailedAttempt(ip: string, now = Date.now()) {
  const a = attempts.get(ip);
  if (!a || now - a.since >= 60_000) attempts.set(ip, { n: 1, since: now });
  else a.n++;
  if (attempts.size > 10_000) attempts.clear();
}

// Reads the email out of Google's ID token. The token came straight from Google's token endpoint over HTTPS, so
// (as OpenID Connect allows) its signature needn't be checked again; its audience, issuer and expiry still are.
export function emailFromIdToken(idToken: string, clientId: string, now = Date.now()): string | null {
  try {
    const claims = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString()) as { aud?: string; iss?: string; exp?: number; email?: string; email_verified?: boolean };
    if (claims.aud !== clientId) return null;
    if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") return null;
    if (!claims.exp || claims.exp * 1000 < now) return null;
    if (!claims.email || claims.email_verified !== true) return null;
    return claims.email.toLowerCase();
  } catch {
    return null;
  }
}
