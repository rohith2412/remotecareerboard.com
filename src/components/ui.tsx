import Link from "next/link";

// `wide` matches the job search page, for the header and footer that sit around every page.
export function Container({ className = "", wide = false, children }: { className?: string; wide?: boolean; children: React.ReactNode }) {
  return <div className={`mx-auto w-full ${wide ? "max-w-[1320px]" : "max-w-6xl"} px-4 sm:px-6 ${className}`}>{children}</div>;
}

// The site's mark: a blue bag with a paper plane. Same drawing as src/app/icon.svg (the browser tab icon).
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="72 74 1110 1110" className={className} aria-hidden>
      <rect x="73" y="75" width="1107" height="1105" rx="105" fill="#0444EC" />
      <rect x="412" y="186" width="430" height="130" rx="55" fill="#fff" />
      <path fill="#fff" d="M176 713 1062 410 574 993 461 910 884 535 432 832 340 1046 396 818Z" />
      <path fill="#03389C" d="M432 832 884 535 461 910 490 931 340 1046Z" />
    </svg>
  );
}

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="flex items-center gap-2 min-[360px]:gap-2.5">
      <LogoMark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
      <span className={`whitespace-nowrap text-[13px] font-bold tracking-tight min-[360px]:text-[15px] sm:text-lg ${dark ? "text-white" : "text-slate-900"}`}>
        remotecareerboard.com
      </span>
    </span>
  );
}

export function SectionHeading({ title, sub, href, linkLabel }: { title: string; sub?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 sm:mb-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h2>
        {sub && <p className="mt-1.5 text-slate-500">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="hidden shrink-0 text-sm font-semibold text-brand-700 hover:text-brand-800 sm:block">
          {linkLabel ?? "View all"} →
        </Link>
      )}
    </div>
  );
}

export function SearchIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

// A page header band for list pages: breadcrumb, title, intro.
export function PageHeader({ crumbs, title, intro, children }: { crumbs?: { href: string; label: string }[]; title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-white">
      <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-80 w-80 rounded-full bg-brand-100/60 blur-3xl" />
      <Container className="relative py-7 sm:py-14">
        {crumbs && (
          <nav className="mb-3 flex flex-wrap items-center gap-1.5 text-sm text-slate-500" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={c.href} className="flex items-center gap-1.5">
                {i > 0 && <span className="text-slate-300">/</span>}
                <Link href={c.href} className="hover:text-brand-700">{c.label}</Link>
              </span>
            ))}
          </nav>
        )}
        <h1 className="max-w-3xl text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">{title}</h1>
        {intro && <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-slate-600 sm:mt-3 sm:text-lg">{intro}</p>}
        {children}
      </Container>
    </section>
  );
}
