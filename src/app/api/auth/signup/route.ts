import type { NextRequest } from "next/server";
import { backTo, findUser, signedIn, User } from "@/lib/accounts";
import { hashPassword, isAdminEmail, noteFailedAttempt, safeNext, tooManyAttempts, validEmail } from "@/lib/admin-auth";
import { clientIp } from "@/lib/blocked-ips";

// The sign-up form: name, email and password.
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const next = safeNext(form.get("next"));
  const keep = { email, name, next };
  const ip = clientIp(req.headers) || "unknown";
  if (tooManyAttempts(ip)) return backTo(req, "/signup", "slow-down", keep);
  if (!validEmail(email)) return backTo(req, "/signup", "email", keep);
  if (password.length < 8) return backTo(req, "/signup", "short", keep);
  // The admin's address signs in with Google, so nobody else can claim it here.
  if (isAdminEmail(email)) return backTo(req, "/signup", "use-google", keep);
  if (await findUser(email)) {
    noteFailedAttempt(ip);
    return backTo(req, "/signup", "taken", keep);
  }
  const user = await User.create({ email, name, passwordHash: hashPassword(password) });
  return signedIn(req, { uid: String(user._id), email, name, via: "password" }, next);
}
