import Link from "next/link";
import { Logo } from "./ui";

export function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export const AUTH_ERRORS: Record<string, string> = {
  wrong: "That email and password don't match an account.",
  "use-google": "This email signs in with Google. Use “Continue with Google”.",
  taken: "There's already an account with that email. Log in instead.",
  email: "Please enter a valid email address.",
  short: "Use a password of at least 8 characters.",
  "slow-down": "Too many tries. Wait a minute and try again.",
  google: "Google didn't confirm the sign-in. Please try again.",
  "google-off": "Google sign-in isn't available yet. Use your email instead.",
  state: "The sign-in took too long. Please try again.",
};

export const input = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100";

// The two-panel sign-in layout: a pitch on the left (wide screens), the form on the right.
export function AuthCard({ title, sub, error, google, next, children, footer }: { title: string; sub: string; error?: string; google: boolean; next: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-sky-500/20 blur-3xl" />
        <Link href="/" className="relative">
          <Logo dark />
        </Link>
        <div className="relative">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">Your next remote job, from the US or Canada.</h2>
          <ul className="mt-8 space-y-4 text-slate-300">
            {["Save jobs and come back to them on any device", "Only real remote roles, straight from company career pages", "Filtered to where you live, with time zones and pay"].map((t) => (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-slate-500">Free for job seekers, always.</p>
      </div>

      <div className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-2 text-slate-500">{sub}</p>
          {error && <p className="mt-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800">{AUTH_ERRORS[error] ?? "Something went wrong. Please try again."}</p>}
          {google && (
            <>
              <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50">
                <GoogleMark />
                Continue with Google
              </a>
              <div className="my-6 flex items-center gap-4 text-xs font-medium uppercase tracking-wider text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                or
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}
          <div className={google ? "" : "mt-8"}>{children}</div>
          <p className="mt-8 text-center text-sm text-slate-500">{footer}</p>
        </div>
      </div>
    </div>
  );
}
