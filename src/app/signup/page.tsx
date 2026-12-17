import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthCard, input } from "@/components/AuthCard";
import { googleConfigured, readSession, safeNext, SESSION_COOKIE } from "@/lib/admin-auth";

export const metadata: Metadata = { title: "Create your account", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ error?: string; email?: string; name?: string; next?: string }> };

export default async function SignupPage({ searchParams }: Props) {
  const { error, email, name, next: nextRaw } = await searchParams;
  const next = safeNext(nextRaw);
  if (readSession((await cookies()).get(SESSION_COOKIE)?.value)) redirect(next);
  return (
    <AuthCard
      title="Create your account"
      sub="Free. Save jobs and pick up where you left off."
      error={error}
      google={googleConfigured()}
      next={next}
      footer={
        <>
          Already have an account?{" "}
          <Link href={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-brand-700 hover:text-brand-800">
            Log in
          </Link>
        </>
      }
    >
      <form action="/api/auth/signup" method="post" className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <label className="block text-sm font-medium text-slate-700">
          Name
          <input name="name" autoComplete="name" defaultValue={name ?? ""} placeholder="Your name" className={input} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Email
          <input type="email" name="email" required autoComplete="email" defaultValue={email ?? ""} placeholder="you@example.com" className={input} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Password
          <input type="password" name="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" className={input} />
        </label>
        <button className="w-full rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-brand-700">Create account</button>
        <p className="text-center text-xs text-slate-400">By signing up you agree to use the site fairly. We never sell your email.</p>
      </form>
    </AuthCard>
  );
}
