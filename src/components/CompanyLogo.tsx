const TINTS = ["bg-emerald-100 text-emerald-800", "bg-sky-100 text-sky-800", "bg-violet-100 text-violet-800", "bg-amber-100 text-amber-800", "bg-rose-100 text-rose-800", "bg-indigo-100 text-indigo-800"];

// The company's logo when its job board shows one, otherwise its initials on a tint picked from its name.
export function CompanyLogo({ name, logo, size = 44 }: { name: string; logo?: string; size?: number }) {
  const initials = name
    .replace(/[^A-Za-z0-9 ]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const radius = size >= 40 ? "rounded-xl" : "rounded-md";
  if (logo) {
    return (
      // Logos come from many hosts, so a plain img (no image optimizer allow-list needed).
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logo} alt={`${name} logo`} width={size} height={size} loading="lazy" className={`shrink-0 ${radius} border border-slate-200 bg-white object-contain p-1`} style={{ width: size, height: size }} />
    );
  }
  const tint = TINTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center ${radius} font-bold ${tint}`} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials || "?"}
    </span>
  );
}
