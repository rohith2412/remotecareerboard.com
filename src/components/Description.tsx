// A job description stored as plain text: paragraphs, and bullet lists where every line starts with a bullet.
export function Description({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean));
  return (
    <div className="prose-job text-[15px] text-stone-800">
      {blocks.map((lines, i) => {
        if (!lines.length) return null;
        if (lines.every((l) => /^[•\-*]\s/.test(l))) {
          return (
            <ul key={i}>
              {lines.map((l, k) => (
                <li key={k}>{l.replace(/^[•\-*]\s+/, "")}</li>
              ))}
            </ul>
          );
        }
        // A short line on its own reads as a heading ("Requirements", "About you").
        if (lines.length === 1 && lines[0].length < 60 && !/[.!?]$/.test(lines[0])) {
          return (
            <h3 key={i} className="mb-2 mt-5 font-semibold text-stone-900">
              {lines[0].replace(/:$/, "")}
            </h3>
          );
        }
        return (
          <p key={i}>
            {lines.map((l, k) => (
              <span key={k}>
                {k > 0 && <br />}
                {l.replace(/^[•\-*]\s+/, "• ")}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
