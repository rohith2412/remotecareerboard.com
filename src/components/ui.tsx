import Link from "next/link";

export function Container({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${className}`}>{children}</div>;
}

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 2 L19 21 L12 17 L5 21 Z" />
        </svg>
      </span>
      <span className={`text-lg font-bold tracking-tight ${dark ? "text-white" : "text-slate-900"}`}>
        Remote<span className="text-brand-600">North</span>
      </span>
    </span>
  );
}

export function SectionHeading({ title, sub, href, linkLabel }: { title: string; sub?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h2>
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
      <Container className="relative py-10 sm:py-14">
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
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{title}</h1>
        {intro && <p className="mt-3 max-w-2xl text-lg leading-relaxed text-slate-600">{intro}</p>}
        {children}
      </Container>
    </section>
  );
}
