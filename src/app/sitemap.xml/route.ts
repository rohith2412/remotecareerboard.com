import { sitemapXml } from "@/lib/sitemap";

export const revalidate = 3600;

// The sitemap: every page and job in this one file, or an index of files once there are too many (lib/sitemap.ts).
export async function GET() {
  return new Response(await sitemapXml(), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" } });
}
