"use client";

// The site's React Bits pieces with our colors and settings, so server pages can use them with plain data.
import Link from "next/link";
import Aurora from "./reactbits/Aurora";
import CountUp from "./reactbits/CountUp";
import LogoLoop from "./reactbits/LogoLoop";
import RotatingText from "./reactbits/RotatingText";
import { CompanyLogo } from "./CompanyLogo";

// Brand blue into sky and indigo, drifting across the top of a dark section.
export function BrandAurora({ className = "", height = 0.42 }: { className?: string; height?: number }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 ${className}`}>
      <Aurora colorStops={["#1e90ff", "#38bdf8", "#6366f1"]} amplitude={1.1} blend={0.55} height={height} layers={2} speed={0.6} glow={0.5} brightness={0.75} opacity={0.55} mouseInteraction={false} />
    </div>
  );
}

// "Now hiring: Software Engineers · 216 open", cycling through the busiest roles.
export function NowHiring({ roles }: { roles: { label: string; count: number }[] }) {
  if (!roles.length) return null;
  const texts = roles.map((r) => `${r.label} · ${r.count.toLocaleString("en-US")} open`);
  return (
    <p className="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm text-slate-300 sm:text-base">
      <span>Now hiring</span>
      <RotatingText
        texts={texts}
        effect="slide"
        rotationInterval={2600}
        staggerDuration={0.015}
        staggerFrom="first"
        mainClassName="overflow-hidden rounded-lg bg-brand-500/15 px-3 py-1 font-semibold text-brand-200 ring-1 ring-brand-400/30"
        aria-live="off"
      />
    </p>
  );
}

// A number that counts up when it scrolls into view.
export function Stat({ value }: { value: number }) {
  return <CountUp to={value} separator="," duration={1.6} />;
}

// Company logos sliding by, each a link to its jobs.
export function HiringLoop({ companies }: { companies: { slug: string; name: string; logo?: string }[] }) {
  return (
    <LogoLoop
      ariaLabel="Companies hiring remotely"
      speed={45}
      gap={16}
      logoHeight={44}
      pauseOnHover
      fadeOut
      fadeOutColor="#ffffff"
      logos={companies.map((c) => ({
        title: c.name,
        node: (
          <Link href={`/companies/${c.slug}`} className="flex items-center gap-2.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700">
            <CompanyLogo name={c.name} logo={c.logo} size={24} />
            {c.name}
          </Link>
        ),
      }))}
    />
  );
}
