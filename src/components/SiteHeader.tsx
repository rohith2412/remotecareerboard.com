"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountMenu } from "./AccountMenu";
import { Logo } from "./ui";

const icon = "h-4 w-4 shrink-0";
const NAV = [
  {
    href: "/jobs",
    label: "Find jobs",
    live: true,
    icon: (
      <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    ),
  },
  { href: "/remote/usa", label: "USA", icon: <span aria-hidden>🇺🇸</span> },
  { href: "/remote/canada", label: "Canada", icon: <span aria-hidden>🇨🇦</span> },
  {
    href: "/companies",
    label: "Companies",
    icon: (
      <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M3 21h18M8 8h3M8 12h3M8 16h3" />
      </svg>
    ),
  },
];

// /jobs/<slug> counts as Find jobs; /remote/usa/... as USA, and so on.
const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

function LiveDot() {
  return (
    <span className="relative flex h-1.5 w-1.5" aria-hidden>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75 motion-reduce:animate-none" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-500" />
    </span>
  );
}

export function SiteHeader() {
  const path = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Close the phone menu when the page changes.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setMenu(false);
  }

  return (
    <header className={`sticky top-0 z-40 bg-white/80 backdrop-blur-xl transition-shadow duration-300 ${scrolled ? "shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)]" : ""}`}>
      <div aria-hidden className="nav-glow h-[3px] w-full" />
      <div className={`border-b transition-colors duration-300 ${scrolled ? "border-transparent" : "border-slate-200/80"}`}>
        <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/jobs" aria-label="Remote Career Board home" className="shrink-0">
            <Logo />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 rounded-full border border-slate-200 bg-slate-50/80 p-1 md:flex">
            {NAV.map((n) => {
              const on = isActive(path, n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition ${on ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-900"}`}
                >
                  <span className={on ? "text-brand-600" : ""}>{n.icon}</span>
                  {n.label}
                  {n.live && <LiveDot />}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 min-[360px]:gap-2">
            <AccountMenu />
            <button
              onClick={() => setMenu((m) => !m)}
              aria-expanded={menu}
              aria-label="Menu"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition md:hidden ${menu ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-700"}`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                {menu ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>

        {menu && (
          <nav aria-label="Main" className="border-t border-slate-100 px-4 pb-4 pt-2 md:hidden">
            {NAV.map((n) => {
              const on = isActive(path, n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium ${on ? "bg-brand-50 text-brand-800" : "text-slate-700"}`}>
                  <span className="flex w-5 justify-center">{n.icon}</span>
                  {n.label}
                  {n.live && <LiveDot />}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
}
