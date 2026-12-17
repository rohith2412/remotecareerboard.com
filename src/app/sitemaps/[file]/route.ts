import { jobEntries, pageEntries, urlset } from "@/lib/sitemap";

const XML = { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" };

// One sitemap file: pages.xml, or jobs-<n>.xml.
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (file === "pages.xml") return new Response(urlset(await pageEntries()), { headers: XML });
  const m = file.match(/^jobs-(\d{1,4})\.xml$/);
  if (!m) return new Response("Not found", { status: 404 });
  const entries = await jobEntries(Number(m[1]));
  if (!entries.length && m[1] !== "0") return new Response("Not found", { status: 404 });
  return new Response(urlset(entries), { headers: XML });
}
