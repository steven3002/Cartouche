import { Check, CircleDashed, CircleX, CloudOff, LoaderCircle, Minus, TriangleExclamationPoint } from "lucide-react";

import { checkedAgo, SHORT, type Band, type CheckRow, type RowStatus } from "../features/check/checkRows.js";

const NODE: Record<RowStatus, string> = {
  pass: "border-ink bg-ink text-white",
  fail: "border-danger bg-danger text-white",
  attention: "border-warning bg-warning text-white",
  pending: "border-dashed border-muted bg-card text-muted",
  unknown: "border-dashed border-muted bg-card text-muted",
  unchecked: "border-line-strong bg-card text-line-strong",
};

function NodeIcon({ status }: { status: RowStatus }) {
  const c = "h-3.5 w-3.5";
  if (status === "pass") return <Check className={c} strokeWidth={3} />;
  if (status === "fail") return <CircleX className={c} strokeWidth={2.5} />;
  if (status === "attention") return <TriangleExclamationPoint className={c} strokeWidth={2.5} />;
  if (status === "unknown") return <CloudOff className={c} strokeWidth={2.5} />;
  if (status === "pending") return <CircleDashed className={c} strokeWidth={2.5} />;
  return <Minus className={c} strokeWidth={2.5} />;
}

/**
 * The five checks as a track: a rail with one node per check, filled up to the last check that
 * passed, and a glowing marker where the check stands now. It repeats the list below it for the
 * eye only (hidden from screen readers).
 */
export function CheckTrack({ rows, band }: { rows: CheckRow[]; band: Band }) {
  const passed = rows.filter((r) => r.status === "pass").length;
  const current = rows.findIndex((r) => r.status !== "pass");
  const marker = current === -1 ? rows.length - 1 : current;
  const fill = band === "verified" ? "linear-gradient(90deg, #B9E838 0%, #88B614 45%, #2F6B1E 100%)" : "linear-gradient(90deg, #565C50, #12160F)";
  const width = passed <= 1 ? 0 : ((Math.min(passed, rows.length) - 1) / (rows.length - 1)) * 100;
  return (
    <div aria-hidden="true" className="px-3.5">
      <div className="relative h-7">
        <div className="absolute left-0 right-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-neutral-tint" />
        <div className="absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full transition-[width] duration-300 ease-out" style={{ width: `${width}%`, background: fill }} />
        {rows.map((r, i) => (
          <span
            key={r.key}
            className={`absolute top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 ${
              band === "verified" && r.status === "pass" ? "border-verified bg-verified text-white" : NODE[r.status]
            } ${i === marker && (band === "verified" || r.status === "pending") ? "shadow-glow" : ""}`}
            style={{ left: `${(i / (rows.length - 1)) * 100}%` }}
          >
            {r.status === "pending" && i === marker ? <LoaderCircle className="h-3.5 w-3.5" strokeWidth={2.5} /> : <NodeIcon status={r.status} />}
          </span>
        ))}
      </div>
      <div className="mt-2 hidden grid-cols-5 text-center text-[11px] font-semibold leading-4 text-muted sm:grid">
        {rows.map((r, i) => (
          <span key={r.key} className={i === 0 ? "-ml-3.5 text-left" : i === rows.length - 1 ? "-mr-3.5 text-right" : ""}>
            {SHORT[r.key]}
          </span>
        ))}
      </div>
    </div>
  );
}

const ROW_WORD: Record<RowStatus, string> = {
  pass: "Passed",
  fail: "Failed",
  attention: "Needs attention",
  pending: "Checking",
  unknown: "Couldn't check",
  unchecked: "Not checked",
};

/** The same five checks as a real list, each with its word, icon and, for the proof, when it ran. */
export function CheckList({ rows, evidence }: { rows: CheckRow[]; evidence?: { href: string; label: string } }) {
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className={`flex gap-3 text-[15px] leading-6 ${r.status === "unchecked" ? "text-muted" : "text-ink"}`}>
          <span
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 anim-fade ${NODE[r.status]}`}
            aria-hidden="true"
          >
            <NodeIcon status={r.status} />
          </span>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="sr-only">{ROW_WORD[r.status]}: </span>
            {r.label}
            {r.key === "proof" && r.checkedAt !== undefined && r.status !== "pending" && (
              <span className="text-muted" title={new Date(r.checkedAt).toUTCString()}>
                {" "}
                · checked {checkedAgo(r.checkedAt)}
              </span>
            )}
            {r.key === "proof" && evidence && r.status === "pass" && (
              <>
                {" "}
                ·{" "}
                <a href={evidence.href} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">
                  {evidence.label} ↗
                </a>
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
