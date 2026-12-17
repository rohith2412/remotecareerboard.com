import Link from "next/link";

// A set of links to other list pages, with how many jobs each has.
export function LinkGrid({ title, links }: { title: string; links: { href: string; label: string; count?: number }[] }) {
  if (!links.length) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-lg font-semibold text-stone-900">{title}</h2>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex items-center justify-between rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm hover:border-brand-600 hover:text-brand-700">
              <span>{l.label}</span>
              {l.count !== undefined && <span className="text-stone-500">{l.count.toLocaleString("en-US")}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
