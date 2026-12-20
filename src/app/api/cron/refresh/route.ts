import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { hasFirewallKey } from "@/lib/firewall/key";

// Refreshes the saved copies of the job pages the local runner changed (scripts/local-cron.ts runs the job checks on
// a computer instead of Vercel, where revalidatePath can't reach the live site's cache). Answers the cron secret or
// the firewall key (derived from ADMIN_PASSWORD, which the computer's .env.local shares with Vercel).
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const byCron = Boolean(secret) && req.headers.get("authorization")?.trim() === `Bearer ${secret}`;
  if (!byCron && !hasFirewallKey(req.headers)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as { paths?: unknown } | null;
  const paths = Array.isArray(body?.paths) ? body.paths.filter((p): p is string => typeof p === "string" && /^\/jobs\/[a-z0-9-]+$/.test(p)).slice(0, 1000) : [];
  for (const path of paths) revalidatePath(path);
  return NextResponse.json({ refreshed: paths.length });
}
