import Link from "next/link";
import { Container } from "@/components/ui";

export default function NotFound() {
  return (
    <Container className="py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">404</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">This page isn&apos;t here</h1>
      <p className="mx-auto mt-3 max-w-md text-slate-600">If it was a job, it has probably been filled: companies take roles down once they&apos;re done hiring.</p>
      <Link href="/jobs" className="mt-8 inline-block rounded-xl bg-brand-600 px-6 py-3 font-semibold text-white transition hover:bg-brand-700">
        See open remote jobs
      </Link>
    </Container>
  );
}
