// The company's logo when its job board shows one, otherwise its initials.
export function CompanyLogo({ name, logo, size = 44 }: { name: string; logo?: string; size?: number }) {
  const initials = name
    .replace(/[^A-Za-z0-9 ]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  if (logo) {
    return (
      // Logos come from many hosts, so a plain img (no image optimizer allow-list needed).
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logo} alt={`${name} logo`} width={size} height={size} loading="lazy" className="shrink-0 rounded-lg border border-stone-200 bg-white object-contain p-1" style={{ width: size, height: size }} />
    );
  }
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-lg bg-brand-100 font-semibold text-brand-900" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials || "?"}
    </span>
  );
}
