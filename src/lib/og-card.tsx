import { ImageResponse } from "next/og";
import { SITE_DOMAIN } from "./site";

// The picture shown when a page is shared (LinkedIn, X, iMessage, Slack...): logo and domain, a big title, a few facts.
export const OG_SIZE = { width: 1200, height: 630 };

function Mark() {
  return (
    <svg width="64" height="64" viewBox="72 74 1110 1110">
      <rect x="73" y="75" width="1107" height="1105" rx="105" fill="#0444EC" />
      <rect x="412" y="186" width="430" height="130" rx="55" fill="#fff" />
      <path fill="#fff" d="M176 713 1062 410 574 993 461 910 884 535 432 832 340 1046 396 818Z" />
      <path fill="#03389C" d="M432 832 884 535 461 910 490 931 340 1046Z" />
    </svg>
  );
}

export function ogCard({ eyebrow, title, facts }: { eyebrow?: string; title: string; facts: string[] }) {
  const size = title.length > 70 ? 54 : title.length > 40 ? 64 : 76;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffffff", padding: "64px 72px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Mark />
          <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: "#0f172a" }}>{SITE_DOMAIN}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {eyebrow && <div style={{ display: "flex", fontSize: 34, fontWeight: 600, color: "#1e6fdc" }}>{eyebrow}</div>}
          <div style={{ display: "flex", fontSize: size, fontWeight: 800, color: "#0f172a", lineHeight: 1.08, letterSpacing: -1.5 }}>{title.length > 110 ? `${title.slice(0, 107)}…` : title}</div>
        </div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {facts.filter(Boolean).slice(0, 4).map((f) => (
            <div key={f} style={{ display: "flex", fontSize: 28, color: "#334155", background: "#f1f5f9", borderRadius: 14, padding: "10px 22px" }}>
              {f}
            </div>
          ))}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
