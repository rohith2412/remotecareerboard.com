"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Me = { name: string; email: string; admin: boolean } | null;

// Log in / Sign up, or the signed-in account's menu. Asked from the browser so every page can stay cached.
export function AccountMenu() {
  const [me, setMe] = useState<Me | undefined>(undefined);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((d: { user: Me }) => setMe(d.user))
      .catch(() => setMe(null));
  }, []);

  if (me === undefined) return <span className="h-10 w-16 sm:w-36" aria-hidden />;
  if (!me) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login" className="whitespace-nowrap rounded-lg px-2 py-2 text-sm font-semibold text-slate-700 min-[360px]:px-3 transition hover:bg-slate-100">
          Log in
        </Link>
        <Link href="/signup" className="hidden whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700 sm:inline-block">
          Sign up
        </Link>
      </div>
    );
  }
  const initial = (me.name || me.email)[0]?.toUpperCase() ?? "?";
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50" aria-expanded={open} aria-haspopup="menu">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 font-bold text-white">{initial}</span>
        <span className="hidden max-w-32 truncate sm:inline">{me.name || me.email.split("@")[0]}</span>
        <span className="text-slate-400">▾</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="border-b border-slate-100 px-3 pb-2 pt-1">
            <div className="truncate text-sm font-semibold text-slate-900">{me.name || "Your account"}</div>
            <div className="truncate text-xs text-slate-500">{me.email}</div>
          </div>
          <Link href="/saved" className="mt-1 block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100" role="menuitem">
            ★ Saved jobs
          </Link>
          {me.admin && (
            <Link href="/admin" className="block rounded-lg px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50" role="menuitem">
              ⚙ Admin panel
            </Link>
          )}
          <form action="/api/auth/signout" method="post">
            <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100" role="menuitem">
              Log out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
