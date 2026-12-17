"use client";

import { useLinkStatus } from "next/link";
import { useEffect } from "react";

// Put inside a <Link>: while that link's page is loading, the page shows the top loading bar and fades the
// job results (both styled in globals.css off the `data-loading` flag on <html>).
export function PendingMark() {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (!pending) return;
    const root = document.documentElement;
    root.dataset.loading = "1";
    return () => {
      delete root.dataset.loading;
    };
  }, [pending]);
  return null;
}
