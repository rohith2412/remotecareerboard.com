import Link from "next/link";
import { Container } from "./ui";

// A set of links to other list pages, with how many jobs each has.
export function LinkGrid({ title, links }: { title: string; links: { href: string; label: string; count?: number }[] }) {
  if (!links.length) return null;
  return (
    <section className="mt-14">
      <h2 className="mb-4 text-xl font-bold text-slate-900">{title}</h2>
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700 hover:shadow-sm">
              <span>{l.label}</span>
              {l.count !== undefined && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{l.count.toLocaleString("en-US")}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export { Container };
