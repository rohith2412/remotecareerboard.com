import { NextResponse, type NextRequest } from "next/server";
import { isAdmin, readSession, SESSION_COOKIE } from "@/lib/admin-auth";

// Who's signed in, for the header's account menu (pages themselves are cached and the same for everyone).
export async function GET(req: NextRequest) {
  const s = readSession(req.cookies.get(SESSION_COOKIE)?.value);
  return NextResponse.json(s ? { user: { name: s.name, email: s.email, admin: isAdmin(s), picture: s.picture ?? null } } : { user: null }, { headers: { "Cache-Control": "private, no-store" } });
}
