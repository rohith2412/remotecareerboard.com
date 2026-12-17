import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthCard, input } from "@/components/AuthCard";
import { googleConfigured, isAdmin, readSession, safeNext, SESSION_COOKIE } from "@/lib/admin-auth";

export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ error?: string; email?: string; next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { error, email, next: nextRaw } = await searchParams;
  const next = safeNext(nextRaw);
  const s = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (s) redirect(next === "/" && isAdmin(s) ? "/admin" : next);
  return (
    <AuthCard
      title="Welcome back"
      sub="Log in to see your saved jobs."
      error={error}
      google={googleConfigured()}
      next={next}
      footer={
        <>
          New here?{" "}
          <Link href={`/signup${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-brand-700 hover:text-brand-800">
            Create an account
          </Link>
        </>
      }
    >
      <form action="/api/auth/login" method="post" className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <label className="block text-sm font-medium text-slate-700">
          Email
          <input type="email" name="email" required autoComplete="email" defaultValue={email ?? ""} placeholder="you@example.com" className={input} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Password
          <input type="password" name="password" required autoComplete="current-password" placeholder="••••••••" className={input} />
        </label>
        <button className="w-full rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-brand-700">Log in</button>
      </form>
    </AuthCard>
  );
}
