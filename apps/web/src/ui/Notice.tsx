import type { ReactNode } from "react";

export type NoticeKind = "error" | "info" | "ok" | "warn";

const COLORS: Record<NoticeKind, { border: string; background: string }> = {
  error: { border: "#b42318", background: "#fef3f2" },
  warn: { border: "#b54708", background: "#fffaeb" },
  info: { border: "#175cd3", background: "#eff8ff" },
  ok: { border: "#067647", background: "#ecfdf3" },
};

/** A plain-English status or refusal message. */
export function Notice({ kind, children }: { kind: NoticeKind; children: ReactNode }) {
  const c = COLORS[kind];
  return (
    <div
      role={kind === "error" || kind === "warn" ? "alert" : "status"}
      style={{ borderLeft: `4px solid ${c.border}`, background: c.background, color: "#101828", padding: "0.6rem 0.9rem", margin: "0.75rem 0", borderRadius: 4 }}
    >
      {children}
    </div>
  );
}
