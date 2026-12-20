// The parts of a job's search markup that JobView also runs in the browser; on their own so it loads nothing else.
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Plain-text description as simple HTML for the markup: paragraphs and bullet lists.
export function descriptionHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length && lines.every((l) => /^[•\-*]\s/.test(l))) return `<ul>${lines.map((l) => `<li>${escapeHtml(l.replace(/^[•\-*]\s+/, ""))}</li>`).join("")}</ul>`;
      return `<p>${lines.map(escapeHtml).join("<br>")}</p>`;
    })
    .join("");
}

// JSON for a <script> tag: "<" escaped so a description can't close the tag.
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
