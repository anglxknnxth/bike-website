// Renders the simple page format used in Admin > Pages:
// blank line = new paragraph, "## " = heading, "- " = bullet list.
export default function RichText({ text = '', className = '' }) {
  const blocks = String(text).replace(/\r/g, '').split(/\n\s*\n/);
  return (
    <div className={`space-y-4 leading-relaxed ${className}`}>
      {blocks.map((block, i) => {
        const lines = block.split('\n').filter((l) => l.trim());
        if (!lines.length) return null;
        if (lines.length === 1 && lines[0].startsWith('## ')) {
          return <h2 key={i} className="heading pt-4 text-2xl">{lines[0].slice(3)}</h2>;
        }
        if (lines.every((l) => l.trim().startsWith('- '))) {
          return (
            <ul key={i} className="list-disc space-y-2 pl-5">
              {lines.map((l, j) => <li key={j}>{l.trim().slice(2)}</li>)}
            </ul>
          );
        }
        // A heading followed directly by text or bullets in the same block.
        if (lines[0].startsWith('## ')) {
          return (
            <div key={i} className="space-y-3">
              <h2 className="heading pt-4 text-2xl">{lines[0].slice(3)}</h2>
              <RichText text={lines.slice(1).join('\n')} />
            </div>
          );
        }
        return <p key={i} className="whitespace-pre-line">{lines.join('\n')}</p>;
      })}
    </div>
  );
}
