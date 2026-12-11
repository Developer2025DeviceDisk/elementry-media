import Link from 'next/link';
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^\s)]+\))/g).map((part, i) => {
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>;
    const match = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (match && (/^\/(?![/\\])[^\\\s]*$/.test(match[2]) || /^https:\/\//.test(match[2])))
      return (
        <Link className="text-primary underline" key={i} href={match[2]}>
          {match[1]}
        </Link>
      );
    return part;
  });
}
export function RichContent({ content }: { content: string }) {
  return (
    <div className="space-y-4 break-words leading-relaxed">
      {content.split('\n').map((line, i) =>
        line.startsWith('### ') ? (
          <h3 className="text-xl font-semibold" key={i}>
            {inline(line.slice(4))}
          </h3>
        ) : line.startsWith('## ') ? (
          <h2 className="text-2xl font-semibold" key={i}>
            {inline(line.slice(3))}
          </h2>
        ) : line.startsWith('# ') ? (
          <h2 className="text-3xl font-semibold" key={i}>
            {inline(line.slice(2))}
          </h2>
        ) : line.startsWith('- ') ? (
          <p className="ml-4" key={i}>
            • {inline(line.slice(2))}
          </p>
        ) : (
          <p key={i}>{inline(line)}</p>
        ),
      )}
    </div>
  );
}
