// A job description stored as plain text: paragraphs, and bullet lists where every line starts with a bullet.
export function Description({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean));
  return (
    <div className="prose-job text-[15px] sm:text-[15.5px]">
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
            <h3 key={i} className="mb-2.5 mt-6 text-base font-bold sm:mb-3 sm:mt-7 sm:text-lg">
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
