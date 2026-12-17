import Link from "next/link";

// Older/newer page links that keep the current filters.
export function Pagination({ page, total, pageSize, path, params }: { page: number; total: number; pageSize: number; path: string; params: Record<string, string> }) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(params);
    if (p > 1) sp.set("page", String(p));
    else sp.delete("page");
    const qs = sp.toString();
    return qs ? `${path}?${qs}` : path;
  };
  return (
    <nav className="mt-6 flex items-center justify-between text-sm" aria-label="Pages">
      {page > 1 ? <Link href={href(page - 1)} className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 hover:border-brand-600">← Newer</Link> : <span />}
      <span className="text-stone-500">
        Page {page} of {pages}
      </span>
      {page < pages ? <Link href={href(page + 1)} className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 hover:border-brand-600">Older →</Link> : <span />}
    </nav>
  );
}
