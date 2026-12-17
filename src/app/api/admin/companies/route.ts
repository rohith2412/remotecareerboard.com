import { NextResponse, type NextRequest } from "next/server";
import { addCompany, importCompanies } from "@/lib/career-pages/registry";

// Admin forms: add one company, or import a CSV (name, career_page_url, website, priority). Answers by sending the
// browser back to /admin with a message.
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const back = (msg: string) => NextResponse.redirect(new URL(`/admin?msg=${encodeURIComponent(msg)}`, req.url), 303);
  if (form.get("action") === "import") {
    const r = await importCompanies(String(form.get("csv") ?? ""), { dryRun: false });
    return back(r.error ?? `Imported ${r.added} of ${r.total} companies; ${r.skipped.length} skipped${r.skipped[0] ? ` (e.g. row ${r.skipped[0].row}: ${r.skipped[0].reason})` : ""}.`);
  }
  const r = await addCompany({ name: form.get("name"), careerPageUrl: form.get("careerPageUrl"), website: form.get("website") || undefined });
  return back("error" in r ? r.error : `Added ${r.company.name} (${r.company.careerPageType}); it's checked on the next run.`);
}
