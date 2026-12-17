import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-bold text-stone-900">This page isn&apos;t here</h1>
      <p className="mt-2 text-stone-600">The job may have closed: companies take roles down once they&apos;re filled.</p>
      <Link href="/jobs" className="mt-6 inline-block rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700">
        See open remote jobs
      </Link>
    </div>
  );
}
