export function RubyText({ text, className = "" }: { text?: string, className?: string }) {
  if (!text) return null;
  const parts = text.split(/([^\[\]]\[[^\]]+\])/g);
  return (
    <span className={className}>
      {parts.filter(Boolean).map((p, i) => {
        const m = p.match(/^([^\[]+)\[([^\]]+)\]$/);
        return m ? (
          <ruby key={i}>
            {m[1]}<rt>{m[2]}</rt>
          </ruby>
        ) : (
          <span key={i}>{p}</span>
        );
      })}
    </span>
  );
}
