import type { ReactNode } from "react";

/** Muestra los .md de src/content/legal: solo "## sección", "- viñeta" y párrafos. El "# título" lo pone la página. */
export function LegalText({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n\s*\n/).map((b) => b.trim()).filter((b) => b && !b.startsWith("# "));
  return <div className="grid gap-3 text-sm leading-relaxed text-ink">
    {blocks.map((block, i): ReactNode => {
      if (block.startsWith("## ")) return <h3 key={i} className="mt-3 text-base font-semibold">{block.slice(3)}</h3>;
      const lines = block.split("\n");
      if (lines.every((l) => l.startsWith("- "))) return <ul key={i} className="grid list-disc gap-1.5 pl-5">{lines.map((l) => <li key={l}>{l.slice(2)}</li>)}</ul>;
      return <p key={i}>{lines.join(" ")}</p>;
    })}
  </div>;
}
