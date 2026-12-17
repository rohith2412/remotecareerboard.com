import Link from "next/link";
import { PendingMark } from "./PendingMark";

// Newer/older page links that keep the current filters.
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
  const btn = "rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-700";
  return (
    <nav className="mt-8 flex items-center justify-between" aria-label="Pages">
      {page > 1 ? (
        <Link href={href(page - 1)} className={btn}>
          ← Previous
          <PendingMark />
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-slate-500">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={btn}>
          Next →
          <PendingMark />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
