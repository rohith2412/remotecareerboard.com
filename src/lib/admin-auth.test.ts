import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSession, emailFromIdToken, isAdminPath, noteFailedAttempt, passwordLoginEnabled, passwordMatches, readSession, tooManyAttempts } from "./admin-auth";

const token = (claims: Record<string, unknown>) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;
const env = { ...process.env };

describe("admin sign-in", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret";
    process.env.ADMIN_EMAILS = "Owner@Example.com, second@example.com";
    process.env.ADMIN_PASSWORD = "pw";
  });
  afterEach(() => {
    process.env = { ...env };
  });

  it("guards /admin and /api/admin only", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/login")).toBe(false);
    expect(isAdminPath("/api/admin/run")).toBe(true);
    expect(isAdminPath("/administrators")).toBe(false);
    expect(isAdminPath("/jobs")).toBe(false);
  });

  it("accepts its own session until it ends, for listed emails only", () => {
    const now = Date.now();
    const { value } = createSession("owner@example.com", now);
    expect(readSession(value, now)).toBe("owner@example.com");
    expect(readSession(value, now + 8 * 86_400_000)).toBeNull();
    expect(readSession(value.replace(/.$/, (c) => (c === "A" ? "B" : "A")), now)).toBeNull();
    process.env.AUTH_SECRET = "another-secret";
    expect(readSession(value, now)).toBeNull();
    process.env.AUTH_SECRET = "test-secret";
    process.env.ADMIN_EMAILS = "second@example.com";
    expect(readSession(value, now)).toBeNull();
  });

  it("reads a verified email for this app out of Google's ID token", () => {
    const ok = { aud: "client", iss: "https://accounts.google.com", exp: Date.now() / 1000 + 600, email: "Owner@Example.com", email_verified: true };
    expect(emailFromIdToken(token(ok), "client")).toBe("owner@example.com");
    expect(emailFromIdToken(token({ ...ok, aud: "other" }), "client")).toBeNull();
    expect(emailFromIdToken(token({ ...ok, iss: "https://evil.example" }), "client")).toBeNull();
    expect(emailFromIdToken(token({ ...ok, email_verified: false }), "client")).toBeNull();
    expect(emailFromIdToken(token({ ...ok, exp: Date.now() / 1000 - 10 }), "client")).toBeNull();
    expect(emailFromIdToken("garbage", "client")).toBeNull();
  });

  it("offers the password only until Google is set up, and slows down guessing", () => {
    expect(passwordLoginEnabled()).toBe(true);
    expect(passwordMatches("pw")).toBe(true);
    expect(passwordMatches("nope")).toBe(false);
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    expect(passwordLoginEnabled()).toBe(false);
    const now = Date.now();
    for (let i = 0; i < 5; i++) noteFailedAttempt("1.2.3.4", now);
    expect(tooManyAttempts("1.2.3.4", now)).toBe(true);
    expect(tooManyAttempts("1.2.3.4", now + 61_000)).toBe(false);
    expect(tooManyAttempts("5.6.7.8", now)).toBe(false);
  });
});
