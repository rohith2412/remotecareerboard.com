import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { googleConfigured, readSession, SESSION_COOKIE } from "@/lib/admin-auth";

export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: false } };

// The header's "Log in": straight to the admin panel when already signed in (or when Google isn't set up yet, where
// /admin asks for the password), otherwise to Google sign-in.
export default async function LoginPage() {
  const signedIn = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  redirect(signedIn || !googleConfigured() ? "/admin" : "/admin/signin");
}
