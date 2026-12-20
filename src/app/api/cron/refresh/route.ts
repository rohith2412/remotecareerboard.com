import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

// Refreshes the saved copies of the job pages the local runner changed (scripts/local-cron.ts runs the job checks on
// a computer instead of Vercel, where revalidatePath can't reach the live site's cache). Same secret as the cron.
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || req.headers.get("authorization")?.trim() !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as { paths?: unknown } | null;
  const paths = Array.isArray(body?.paths) ? body.paths.filter((p): p is string => typeof p === "string" && /^\/jobs\/[a-z0-9-]+$/.test(p)).slice(0, 1000) : [];
  for (const path of paths) revalidatePath(path);
  return NextResponse.json({ refreshed: paths.length });
}
