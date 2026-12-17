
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

export const label = "block text-[13px] font-medium text-slate-700";

export const input = "mt-1.5 h-10 w-full rounded-lg border border-slate-300/80 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-[3px] focus:ring-brand-100";

export const submit = "mt-2 h-10 w-full rounded-lg bg-brand-600 text-sm font-semibold text-white transition hover:bg-brand-700";

// Sign-in layout: a compact centered card on a light grey page.
export function AuthCard({ title, sub, error, google, next, children, footer }: { title: string; sub: string; error?: string; google: boolean; next: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] justify-center bg-slate-50 px-4 pb-16 pt-10 sm:pt-16">
      <div className="w-full max-w-[400px]">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.18)] sm:p-8">
          <div className="text-center">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-1 text-sm text-slate-500">{sub}</p>
          </div>
          {error && <p className="mt-5 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{AUTH_ERRORS[error] ?? "Something went wrong. Please try again."}</p>}
          {google && (
            <>
              <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className="mt-6 flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300/80 text-sm font-medium text-slate-800 transition hover:bg-slate-50">
                <GoogleMark />
                Continue with Google
              </a>
              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                or
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}
          <div className={google ? "" : "mt-6"}>{children}</div>
        </div>
        <p className="mt-5 text-center text-sm text-slate-500">{footer}</p>
      </div>
    </div>
  );
}
