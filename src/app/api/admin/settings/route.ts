import { NextResponse, type NextRequest } from "next/server";
import { setDiscovery } from "@/lib/career-pages/discovery";
import { setPublishing } from "@/lib/career-pages/jobs";
import { changeRules, type RuleChange } from "@/lib/firewall-store";

// Admin switches: publishing and discovery on or off, and the firewall's address and country rules.
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const what = String(form.get("what") ?? "");
  let msg = "Nothing changed.";
  if (what === "publishing") msg = `Publishing is ${(await setPublishing(form.get("on") === "1")).enabled ? "on" : "off"}.`;
  if (what === "discovery") msg = `Finding new companies is ${(await setDiscovery(form.get("on") === "1")).enabled ? "on" : "off"}.`;
  if (what === "firewall") {
    const r = await changeRules({ action: String(form.get("action")) as RuleChange["action"], value: String(form.get("value") ?? "") });
    msg = "error" in r ? r.error : "Firewall rules saved; every copy of the site picks them up within a minute.";
  }
  return NextResponse.redirect(new URL(`/admin?msg=${encodeURIComponent(msg)}`, req.url), 303);
}
