"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StarIcon } from "./icons";

// Save / Saved on a job page. Signed out, it takes you to log in and brings you back.
export function SaveButton({ slug }: { slug: string }) {
  const router = useRouter();
  const [state, setState] = useState<{ signedIn: boolean; saved: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch(`/api/saved?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then(setState)
      .catch(() => setState({ signedIn: false, saved: false }));
  }, [slug]);

  async function toggle() {
    if (!state?.signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/jobs/${slug}`)}`);
      return;
    }
    setBusy(true);
    const r = await fetch("/api/saved", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }) });
    if (r.ok) setState({ signedIn: true, saved: ((await r.json()) as { saved: boolean }).saved });
    setBusy(false);
  }

  const saved = state?.saved;
  return (
    <button onClick={toggle} disabled={busy} className={`flex w-full items-center justify-center gap-2 rounded-xl border px-5 py-3 font-semibold transition ${saved ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"}`}>
      <StarIcon filled={!!saved} />
      {saved ? "Saved" : "Save job"}
    </button>
  );
}
