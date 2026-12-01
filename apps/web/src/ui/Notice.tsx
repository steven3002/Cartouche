import { Check, CircleX, Info, TriangleExclamationPoint, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type NoticeKind = "error" | "info" | "ok" | "warn";

/**
 * Each kind has its own colour band, icon shape and word, so it reads without colour. Green is kept
 * for a verified identity alone, so a done step ("ok") is ink on sage, not green.
 */
const KINDS: Record<NoticeKind, { box: string; icon: LucideIcon; iconClass: string; word: string }> = {
  error: { box: "border-danger/50 bg-danger-tint", icon: CircleX, iconClass: "text-danger", word: "Problem" },
  warn: { box: "border-warning/50 bg-warning-tint", icon: TriangleExclamationPoint, iconClass: "text-warning", word: "Needs attention" },
  info: { box: "border-line-strong/50 bg-neutral-tint", icon: Info, iconClass: "text-muted", word: "Note" },
  ok: { box: "border-ink/20 bg-sage", icon: Check, iconClass: "text-ink", word: "Done" },
};

/** A plain-English status or refusal message. */
export function Notice({ kind, children }: { kind: NoticeKind; children: ReactNode }) {
  const k = KINDS[kind];
  const Icon = k.icon;
  return (
    <div
      role={kind === "error" || kind === "warn" ? "alert" : "status"}
      className={`my-3 flex gap-3 rounded-2xl border px-4 py-3 text-[15px] leading-6 text-ink ${k.box}`}
    >
      <Icon aria-hidden="true" className={`mt-0.5 h-5 w-5 shrink-0 ${k.iconClass}`} strokeWidth={2} />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <span className="sr-only">{k.word}: </span>
        {children}
      </div>
    </div>
  );
}
