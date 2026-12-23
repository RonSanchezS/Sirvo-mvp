"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

/** Copia `text`; si el navegador no deja, lo muestra seleccionable para copiarlo a mano. */
export function CopyButton({ text, label, className, onCopied }: {
  text: string; label: string; className?: string; onCopied?: () => void;
}) {
  const [copied, setCopied] = useState<boolean | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopied?.();
    } catch {
      setCopied(false);
    }
  }
  return <>
    <Button type="button" variant="outline" onClick={() => void copy()} className={className}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}<span aria-live="polite">{copied ? "Copiado" : label}</span>
    </Button>
    {copied === false && <p role="alert" className="basis-full text-sm text-brand-strong">
      El navegador no dejó copiar. Cópialo a mano: <span className="break-all whitespace-pre-line select-all">{text}</span></p>}
  </>;
}
