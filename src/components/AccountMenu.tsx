"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GearIcon, StarIcon } from "./icons";

type Me = { name: string; email: string; admin: boolean; picture: string | null } | null;

// The Google profile photo when there is one (and it loads), otherwise the first letter on brand green.
function Avatar({ me, size }: { me: NonNullable<Me>; size: number }) {
  const [broken, setBroken] = useState(false);
  const initial = (me.name || me.email)[0]?.toUpperCase() ?? "?";
  if (me.picture && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a tiny remote avatar; not worth the image optimizer
      <img src={me.picture} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    );
  }
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial}
    </span>
  );
}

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
        <Link href="/login" className="whitespace-nowrap rounded-full px-2 py-2 text-sm font-semibold text-slate-700 min-[360px]:px-3 transition hover:bg-slate-100">
          Log in
        </Link>
        <Link href="/signup" className="hidden items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-brand-500 to-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgba(30,144,255,0.55)] transition hover:brightness-110 sm:inline-flex">
          Sign up free <span aria-hidden>→</span>
        </Link>
      </div>
    );
  }
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex rounded-full ring-2 ring-white ring-offset-2 ring-offset-slate-200 transition hover:ring-offset-brand-400" aria-expanded={open} aria-haspopup="menu" aria-label="Your account">
        <Avatar me={me} size={38} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="flex items-center gap-3 border-b border-slate-100 px-3 pb-3 pt-1">
            <Avatar me={me} size={36} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-900">{me.name || "Your account"}</div>
              <div className="truncate text-xs text-slate-500">{me.email}</div>
            </div>
          </div>
          <Link href="/saved" className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100" role="menuitem">
            <StarIcon className="h-4 w-4 text-slate-400" />
            Saved jobs
          </Link>
          {me.admin && (
            <Link href="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50" role="menuitem">
              <GearIcon className="h-4 w-4" />
              Admin panel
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
