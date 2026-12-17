import type { NextRequest } from "next/server";
import { backTo, findUser, signedIn, User } from "@/lib/accounts";
import { adminPasswordLogin, checkPassword, noteFailedAttempt, safeNext, tooManyAttempts } from "@/lib/admin-auth";
import { clientIp } from "@/lib/blocked-ips";

// The login form: email and password.
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const next = safeNext(form.get("next"));
  const keep = { email, next };
  const ip = clientIp(req.headers) || "unknown";
  if (tooManyAttempts(ip)) return backTo(req, "/login", "slow-down", keep);

  // The admin's own password, while Google sign-in isn't set up here.
  if (adminPasswordLogin(email, password)) {
    const user = await User.findOneAndUpdate({ email }, { $set: { lastLoginAt: new Date() }, $setOnInsert: { email } }, { upsert: true, new: true });
    return signedIn(req, { uid: String(user!._id), email, name: user!.name, via: "admin-password" }, next);
  }

  const user = await findUser(email);
  if (!user || !user.passwordHash || !checkPassword(password, user.passwordHash)) {
    noteFailedAttempt(ip);
    return backTo(req, "/login", user && !user.passwordHash ? "use-google" : "wrong", keep);
  }
  user.lastLoginAt = new Date();
  await user.save();
  return signedIn(req, { uid: String(user._id), email, name: user.name, via: "password" }, next);
}
