import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { TestnetChip } from "./TestnetChip.js";

export function formatDateTime(seconds: bigint | number): string {
  return new Date(Number(seconds) * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/**
 * A pay request drawn as a sealed ticket: amount, note, payee, the signed-terms seal and the expiry,
 * then a perforation and a stub that holds the action, a stamp or the QR code.
 */
export function Ticket(props: {
  id?: bigint;
  amount: string;
  note: string;
  payee: ReactNode;
  expiry?: bigint;
  /** "Preview" for a request that is not on chain yet: the seal line then says what will happen. */
  preview?: boolean;
  stamp?: ReactNode;
  stub: ReactNode;
}) {
  const { id, amount, note, payee, expiry, preview = false, stamp, stub } = props;
  return (
    <article aria-label={preview ? "Preview of your pay request" : `Pay request ${id?.toString() ?? ""}`} className="relative">
      <div className="relative rounded-t-panel border border-b-0 border-line bg-card px-5 pb-6 pt-5 shadow-card sm:px-8 sm:pt-7">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
            {preview ? "Preview · pay request" : `Pay request #${id?.toString()}`}
          </p>
          <TestnetChip />
        </div>
        <p className="mono mt-4 text-[40px] font-bold leading-[48px] tracking-tight text-ink [font-variant-numeric:tabular-nums] sm:text-5xl sm:leading-[56px]">
          {amount}
        </p>
        {note ? <p className="mt-1 text-[17px] leading-7 text-ink [overflow-wrap:anywhere]">“{note}”</p> : <p className="mt-1 text-[15px] text-muted">No note</p>}
        {stamp && <div className="pointer-events-none absolute right-5 top-16 sm:right-8 sm:top-20">{stamp}</div>}

        <div className="mt-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-muted">To</p>
          {payee}
        </div>

        <div className="mt-6 flex gap-3 rounded-2xl bg-sage px-4 py-3">
          <ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
          <p className="text-[15px] leading-6 text-ink">
            {preview
              ? "You sign these terms with ML-DSA-87 in QoreX and the contract checks them before storing. Nobody can edit them afterwards."
              : "Terms signed by the payee with ML-DSA-87 and checked on chain. They can't be edited."}
            {expiry !== undefined && (
              <span className="mt-1 block font-semibold" title={new Date(Number(expiry) * 1000).toUTCString()}>
                Valid until {formatDateTime(expiry)}
              </span>
            )}
          </p>
        </div>
      </div>
      {/* The perforation: two notches and a dashed line, as on a paper ticket. */}
      <div className="relative h-6 border-x border-line bg-card" aria-hidden="true">
        <span className="absolute -left-3 top-0 h-6 w-6 rounded-full border border-line bg-paper [clip-path:inset(0_0_0_50%)]" />
        <span className="absolute -right-3 top-0 h-6 w-6 rounded-full border border-line bg-paper [clip-path:inset(0_50%_0_0)]" />
        <span className="absolute left-5 right-5 top-1/2 border-t-2 border-dashed border-line-strong" />
      </div>
      <div className="rounded-b-panel border border-t-0 border-line bg-card px-5 pb-6 pt-3 shadow-card sm:px-8">{stub}</div>
    </article>
  );
}

/** PAID or EXPIRED, inked like a rubber stamp: a fact, so ink rather than a verdict colour. */
export function Stamp({ kind, date }: { kind: "paid" | "expired"; date?: string }) {
  const tone = kind === "paid" ? "border-ink text-ink" : "border-muted text-muted";
  return (
    <span className={`mono inline-flex -rotate-6 flex-col items-center rounded-xl border-[3px] bg-card/90 px-4 py-1.5 text-center ${tone}`}>
      <span className="text-xl font-bold uppercase tracking-[0.2em]">{kind}</span>
      {date && <span className="text-xs font-bold">{date}</span>}
    </span>
  );
}
