import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

/** Copies `text`; the label says "Copied" for two seconds, announced politely. */
export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true))}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-ink/20 bg-card px-4 text-sm font-semibold text-ink hover:border-ink ${className}`}
    >
      {copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
