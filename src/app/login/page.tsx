import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { googleConfigured, passwordLoginEnabled, readSession, SESSION_COOKIE } from "@/lib/admin-auth";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: false } };

const ERRORS: Record<string, string> = {
  "not-allowed": "That Google account doesn't have access.",
  google: "Google didn't confirm the sign-in. Please try again.",
  state: "The sign-in took too long. Please try again.",
  password: "That password isn't right.",
  "slow-down": "Too many tries. Wait a minute and try again.",
  setup: "Sign-in isn't set up on this server yet.",
};

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; signedout?: string }> }) {
  if (readSession((await cookies()).get(SESSION_COOKIE)?.value)) redirect("/admin");
  const { error, signedout } = await searchParams;
  const google = googleConfigured();
  const password = passwordLoginEnabled();
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-xl text-brand-600">●</span>
          <h1 className="mt-3 text-xl font-bold text-stone-900">Log in to {SITE_NAME}</h1>
          <p className="mt-1 text-sm text-stone-500">For the site&apos;s admins.</p>
        </div>

        {signedout && !error && <p className="mb-4 rounded-lg bg-stone-100 px-3 py-2 text-center text-sm text-stone-700">You&apos;re signed out.</p>}
        {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-800">{ERRORS[error] ?? "Sign-in failed. Please try again."}</p>}

        {google && (
          <a href="/api/auth/google" className="flex w-full items-center justify-center gap-3 rounded-lg border border-stone-300 bg-white px-4 py-2.5 font-medium text-stone-800 shadow-sm transition hover:bg-stone-50">
            <GoogleMark />
            Continue with Google
          </a>
        )}

        {password && (
          <form action="/api/auth/password" method="post" className="space-y-3">
            <label className="block text-sm font-medium text-stone-700">
              Password
              <input type="password" name="password" required autoFocus autoComplete="current-password" className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100" />
            </label>
            <button className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-semibold text-white transition hover:bg-brand-700">Log in</button>
            <p className="text-center text-xs text-stone-400">Google sign-in replaces this once it&apos;s set up.</p>
          </form>
        )}

        {!google && !password && <p className="text-center text-sm text-stone-600">{ERRORS.setup}</p>}

        <p className="mt-6 text-center text-sm">
          <Link href="/" className="text-stone-500 hover:text-brand-700">
            ← Back to jobs
          </Link>
        </p>
      </div>
    </div>
  );
}
