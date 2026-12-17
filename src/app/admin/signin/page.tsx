import type { Metadata } from "next";
import { googleConfigured } from "@/lib/admin-auth";

export const metadata: Metadata = { title: "Admin sign-in", robots: { index: false, follow: false } };

const ERRORS: Record<string, string> = {
  "not-allowed": "That Google account isn't allowed into the admin area.",
  google: "Google didn't confirm the sign-in. Please try again.",
  state: "The sign-in expired. Please try again.",
  setup: "Google sign-in isn't set up yet (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and AUTH_SECRET).",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string; signedout?: string }> }) {
  const { error, signedout } = await searchParams;
  return (
    <div className="mx-auto max-w-sm rounded-xl border border-stone-200 bg-white p-6 text-center">
      <h1 className="text-xl font-bold text-stone-900">Admin</h1>
      {signedout && <p className="mt-3 text-sm text-stone-600">You&apos;re signed out.</p>}
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{ERRORS[error] ?? "Sign-in failed."}</p>}
      {googleConfigured() ? (
        <a href="/api/auth/google" className="mt-5 inline-block rounded-lg bg-stone-900 px-4 py-2.5 font-semibold text-white hover:bg-stone-700">
          Sign in with Google
        </a>
      ) : (
        <p className="mt-4 text-sm text-stone-600">Google sign-in isn&apos;t set up, so /admin asks for ADMIN_PASSWORD instead.</p>
      )}
    </div>
  );
}
