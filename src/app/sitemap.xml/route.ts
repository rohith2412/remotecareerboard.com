import { sitemapIndex } from "@/lib/sitemap";

export const revalidate = 3600;

// The sitemap index, naming each sitemap file (see lib/sitemap.ts).
export async function GET() {
  return new Response(await sitemapIndex(), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" } });
}
