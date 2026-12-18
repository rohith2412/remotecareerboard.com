import { ogCard, OG_SIZE } from "@/lib/og-card";

export const alt = "Remote Career Board: remote jobs open to people in the US and Canada";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard({ eyebrow: "Remote Career Board", title: "Remote jobs open to people in the US & Canada", facts: ["Straight from company career pages", "Updated every 15 minutes", "Free"] });
}
