// Accounts and sign-in.
//
// Anyone can sign up and log in, with email and password or with Google. A signed session cookie (AUTH_SECRET)
// names the account, its email and how it signed in.
//
// The admin area (/admin, /api/admin) is for the emails in ADMIN_EMAILS, and only when Google vouched for that
// email ("Continue with Google"), so nobody can take the admin by signing up with someone else's address. Email
// sign-up refuses the admin emails for the same reason. Until Google sign-in is set up on a server, an admin email
// can log in with ADMIN_PASSWORD on the normal form instead.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "session";
export const STATE_COOKIE = "oauth_state";
const SESSION_DAYS = 30;

export type Via = "google" | "password" | "admin-password";
// `picture` is the Google profile photo, when the account signed in with Google and has one.
export type Session = { uid: string; email: string; name: string; via: Via; picture?: string };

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

// The admin: an admin email that Google confirmed, or that used the admin password.
export function isAdmin(s: Session | null): boolean {
  // Google's word for it; the stand-in admin password only counts until Google sign-in is set up.
  return Boolean(s && isAdminEmail(s.email) && (s.via === "google" || (s.via === "admin-password" && !googleConfigured())));
}

const b64url = (buf: Buffer) => buf.toString("base64url");
const sign = (data: string) => b64url(createHmac("sha256", process.env.AUTH_SECRET ?? "").update(data).digest());

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// "<payload>.<signature>", the payload holding the session and when it ends.
export function createSession(s: Session, now = Date.now()) {
  const payload = b64url(Buffer.from(JSON.stringify({ ...s, email: s.email.toLowerCase(), exp: now + SESSION_DAYS * 86_400_000 })));
  return { value: `${payload}.${sign(payload)}`, maxAge: SESSION_DAYS * 86_400 };
}

export function readSession(value: string | undefined, now = Date.now()): Session | null {
  if (!value || !process.env.AUTH_SECRET) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session & { exp: number };
    if (typeof s.email !== "string" || !(s.exp > now)) return null;
    return { uid: String(s.uid ?? ""), email: s.email, name: String(s.name ?? ""), via: s.via, ...(safePicture(s.picture) ? { picture: s.picture } : {}) };
  } catch {
    return null;
  }
}

export function cookieOptions(secure: boolean, maxAge: number) {
  return { httpOnly: true, secure, sameSite: "lax" as const, path: "/", maxAge };
}

export function newState() {
  return b64url(randomBytes(24));
}

// ---- Passwords ----

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${b64url(salt)}$${b64url(scryptSync(password, salt, 32))}`;
}

export function checkPassword(password: string, stored: string) {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  return safeEqual(b64url(scryptSync(password, Buffer.from(salt, "base64url"), 32)), hash);
}

// The admin password on the login form, only while Google isn't set up.
export function adminPasswordLogin(email: string, password: string) {
  const admin = process.env.ADMIN_PASSWORD;
  return !googleConfigured() && Boolean(admin) && isAdminEmail(email) && safeEqual(password, admin!);
}

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 254;

// Only same-site paths after sign-in ("/jobs/x"), never another site.
export function safeNext(next: unknown, fallback = "/") {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : fallback;
}

// A few failed tries from one address in a minute, and it waits (per server instance; the firewall also limits).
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
// Google profile photos only (served from googleusercontent.com over https), so nothing else ends up in an <img>.
export function safePicture(url: unknown): url is string {
  if (typeof url !== "string" || url.length > 500) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (u.hostname === "googleusercontent.com" || u.hostname.endsWith(".googleusercontent.com"));
  } catch {
    return false;
  }
}

export function claimsFromIdToken(idToken: string, clientId: string, now = Date.now()): { email: string; sub: string; name: string; picture?: string } | null {
  try {
    const c = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString()) as { aud?: string; iss?: string; exp?: number; email?: string; email_verified?: boolean; sub?: string; name?: string; picture?: string };
    if (c.aud !== clientId) return null;
    if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") return null;
    if (!c.exp || c.exp * 1000 < now) return null;
    if (!c.email || c.email_verified !== true) return null;
    return { email: c.email.toLowerCase(), sub: c.sub ?? "", name: c.name ?? "", ...(safePicture(c.picture) ? { picture: c.picture } : {}) };
  } catch {
    return null;
  }
}
