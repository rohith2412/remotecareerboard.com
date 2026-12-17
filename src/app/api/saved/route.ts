import { NextResponse, type NextRequest } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/admin-auth";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";

const NO_STORE = { "Cache-Control": "private, no-store" };
const SLUG = /^[a-z0-9-]{1,120}$/;

// Whether a job is saved (GET ?slug=), and saving or unsaving it (POST {slug}).
export async function GET(req: NextRequest) {
  const s = readSession(req.cookies.get(SESSION_COOKIE)?.value);
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  if (!s?.uid) return NextResponse.json({ signedIn: false, saved: false }, { headers: NO_STORE });
  await connectDB();
  const saved = SLUG.test(slug) && Boolean(await User.exists({ _id: s.uid, savedJobs: slug }));
  return NextResponse.json({ signedIn: true, saved }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const s = readSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!s?.uid) return NextResponse.json({ error: "Log in to save jobs" }, { status: 401, headers: NO_STORE });
  const { slug } = (await req.json().catch(() => ({}))) as { slug?: string };
  if (!slug || !SLUG.test(slug)) return NextResponse.json({ error: "Bad job" }, { status: 400, headers: NO_STORE });
  await connectDB();
  const had = await User.exists({ _id: s.uid, savedJobs: slug });
  await User.updateOne({ _id: s.uid }, had ? { $pull: { savedJobs: slug } } : { $push: { savedJobs: { $each: [slug], $position: 0, $slice: 500 } } });
  return NextResponse.json({ saved: !had }, { headers: NO_STORE });
}
