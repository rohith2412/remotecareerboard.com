// The admin area (/admin and /api/admin) asks for a password with the browser's own sign-in box (HTTP Basic auth).
// The password is ADMIN_PASSWORD in the environment; without it the admin area stays shut.
import { timingSafeEqual } from "node:crypto";

export function isAdminPath(path: string) {
  return path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/");
}

export function adminAuthorized(header: string | null): boolean {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || !header?.startsWith("Basic ")) return false;
  let given = "";
  try {
    given = atob(header.slice(6)).split(":").slice(1).join(":");
  } catch {
    return false;
  }
  const a = Buffer.from(given);
  const b = Buffer.from(password);
  return a.length === b.length && timingSafeEqual(a, b);
}
