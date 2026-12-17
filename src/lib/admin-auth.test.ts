import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adminPasswordLogin, checkPassword, claimsFromIdToken, createSession, hashPassword, isAdmin, isAdminPath, noteFailedAttempt, readSession, safeNext, tooManyAttempts, type Session } from "./admin-auth";

const token = (claims: Record<string, unknown>) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;
const env = { ...process.env };
const owner = (via: Session["via"]): Session => ({ uid: "u1", email: "owner@example.com", name: "Owner", via });

describe("accounts and sign-in", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret";
    process.env.ADMIN_EMAILS = "Owner@Example.com";
    process.env.ADMIN_PASSWORD = "pw";
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
  });
  afterEach(() => {
    process.env = { ...env };
  });

  it("guards /admin and /api/admin only", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/api/admin/run")).toBe(true);
    expect(isAdminPath("/login")).toBe(false);
    expect(isAdminPath("/administrators")).toBe(false);
  });

  it("keeps a session until it ends and refuses tampering", () => {
    const now = Date.now();
    const { value } = createSession(owner("password"), now);
    expect(readSession(value, now)).toMatchObject({ uid: "u1", email: "owner@example.com", via: "password" });
    const withPhoto = createSession({ ...owner("google"), picture: "https://lh3.googleusercontent.com/a/p" }, now).value;
    expect(readSession(withPhoto, now)?.picture).toBe("https://lh3.googleusercontent.com/a/p");
    expect(readSession(value, now + 31 * 86_400_000)).toBeNull();
    expect(readSession(value.replace(/.$/, (c) => (c === "A" ? "B" : "A")), now)).toBeNull();
    process.env.AUTH_SECRET = "another-secret";
    expect(readSession(value, now)).toBeNull();
  });

  it("lets the admin email in only when Google confirmed it, or with the admin password", () => {
    expect(isAdmin(owner("google"))).toBe(true);
    expect(isAdmin(owner("admin-password"))).toBe(true);
    // Someone who signed up with the admin's address and a password of their own: not the admin.
    expect(isAdmin(owner("password"))).toBe(false);
    expect(isAdmin({ ...owner("google"), email: "someone@example.com" })).toBe(false);
    expect(isAdmin(null)).toBe(false);
    // Once Google is set up, an old admin-password login no longer counts.
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    expect(isAdmin(owner("admin-password"))).toBe(false);
    expect(isAdmin(owner("google"))).toBe(true);
  });

  it("takes the admin password only for the admin email, and only until Google is set up", () => {
    expect(adminPasswordLogin("owner@example.com", "pw")).toBe(true);
    expect(adminPasswordLogin("owner@example.com", "nope")).toBe(false);
    expect(adminPasswordLogin("someone@example.com", "pw")).toBe(false);
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    expect(adminPasswordLogin("owner@example.com", "pw")).toBe(false);
  });

  it("hashes passwords", () => {
    const h = hashPassword("correct horse");
    expect(h).toMatch(/^scrypt\$/);
    expect(checkPassword("correct horse", h)).toBe(true);
    expect(checkPassword("wrong horse", h)).toBe(false);
    expect(hashPassword("correct horse")).not.toBe(h);
  });

  it("reads a verified email for this app out of Google's ID token", () => {
    const ok = { aud: "client", iss: "https://accounts.google.com", exp: Date.now() / 1000 + 600, email: "Owner@Example.com", email_verified: true, sub: "123", name: "Owner" };
    expect(claimsFromIdToken(token(ok), "client")).toEqual({ email: "owner@example.com", sub: "123", name: "Owner" });
    expect(claimsFromIdToken(token({ ...ok, aud: "other" }), "client")).toBeNull();
    expect(claimsFromIdToken(token({ ...ok, iss: "https://evil.example" }), "client")).toBeNull();
    expect(claimsFromIdToken(token({ ...ok, email_verified: false }), "client")).toBeNull();
    expect(claimsFromIdToken(token({ ...ok, exp: Date.now() / 1000 - 10 }), "client")).toBeNull();
    expect(claimsFromIdToken("garbage", "client")).toBeNull();
    // The profile photo comes along only from Google's own image host.
    expect(claimsFromIdToken(token({ ...ok, picture: "https://lh3.googleusercontent.com/a/abc=s96-c" }), "client")?.picture).toBe("https://lh3.googleusercontent.com/a/abc=s96-c");
    expect(claimsFromIdToken(token({ ...ok, picture: "https://evil.example/x.png" }), "client")?.picture).toBeUndefined();
    expect(claimsFromIdToken(token({ ...ok, picture: "javascript:alert(1)" }), "client")?.picture).toBeUndefined();
  });

  it("only sends people on to this site after sign-in", () => {
    expect(safeNext("/jobs/x")).toBe("/jobs/x");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });

  it("slows down guessing", () => {
    const now = Date.now();
    for (let i = 0; i < 5; i++) noteFailedAttempt("1.2.3.4", now);
    expect(tooManyAttempts("1.2.3.4", now)).toBe(true);
    expect(tooManyAttempts("1.2.3.4", now + 61_000)).toBe(false);
    expect(tooManyAttempts("5.6.7.8", now)).toBe(false);
  });
});
