import { OctagonX } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { AddressDiff } from "../../ui/AddressDiff.js";
import { REFUSALS } from "../../ui/refusals.js";
import { ui } from "../../ui/styles.js";
import type { KnownAddress } from "./history.js";
import { diffGroups, findLookalikes } from "./match.js";

function knownPhrase(source: KnownAddress["source"] | undefined): string {
  return source === "verified" ? "seen verified" : "paid before";
}

function shortDate(at: number | undefined): string {
  return at ? new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
}

/**
 * Shows `children` (the pay button) only when `address` imitates none of the `known` addresses, or
 * after the payer has tapped every differing group to compare it and ticked the confirmation.
 * "Don't pay" is the main action. `onBlocked` tells the page whether the block is in force, so it
 * can hide the payee's seal meanwhile.
 */
export function LookalikeGate({
  address,
  known,
  history = [],
  children,
  onBlocked,
  onDontPay,
}: {
  address: string;
  known: readonly string[];
  history?: readonly KnownAddress[];
  children: ReactNode;
  onBlocked?: (blocked: boolean) => void;
  onDontPay?: () => void;
}) {
  const navigate = useNavigate();
  const [confirmed, setConfirmed] = useState(false);
  const [tapped, setTapped] = useState<ReadonlySet<number>>(new Set());
  const headingRef = useRef<HTMLHeadingElement>(null);
  const matches = useMemo(() => findLookalikes(address, known), [address, known]);
  const blocked = matches.length > 0 && !confirmed;

  useEffect(() => onBlocked?.(blocked), [blocked, onBlocked]);
  useEffect(() => {
    if (matches.length > 0) headingRef.current?.focus();
  }, [matches.length]);

  if (matches.length === 0) return <>{children}</>;

  const required = new Set(matches.flatMap((m) => diffGroups(m, address).filter((g) => g.differing.length > 0).map((g) => g.index)));
  const done = [...required].filter((g) => tapped.has(g)).length;
  const allTapped = done === required.size;
  const entryOf = (m: string) => history.find((h) => h.address === m);
  const first = entryOf(matches[0]);
  const groupsList = [...required].sort((a, b) => a - b).map((g) => g + 1);
  const differingChars = diffGroups(matches[0], address).reduce((n, g) => n + g.differing.length, 0);

  return (
    <div>
      <section
        role="alert"
        aria-labelledby="lookalike-heading"
        className="anim-fade relative overflow-hidden rounded-card border-2 border-danger bg-card p-5 shadow-card sm:p-6"
      >
        <div className="absolute inset-x-0 top-0 h-1.5 bg-danger" aria-hidden="true" />
        <p className="sr-only">
          {REFUSALS.lookalike} Blocked. This address shares its first 3 and last 4 characters with an address you {knownPhrase(first?.source)}
          {first?.at ? ` on ${shortDate(first.at)}` : ""}, but {differingChars} of 40 characters differ, in groups {groupsList.join(", ")}.
        </p>
        <div className="flex items-start gap-3">
          <span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger text-white">
            <OctagonX aria-hidden="true" className="h-6 w-6" />
          </span>
          <div>
            <h2 id="lookalike-heading" ref={headingRef} tabIndex={-1} className="text-[22px] font-bold leading-7 text-ink focus:outline-none">
              Stop: this address imitates one you've {knownPhrase(first?.source)}.
            </h2>
            <p className="mt-1 text-[15px] leading-6 text-ink" aria-hidden="true">
              {REFUSALS.lookalike} It copies the first and last characters, which is all most wallets show.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
          <button type="button" className={`${ui.danger} sm:min-w-44`} onClick={onDontPay ?? (() => navigate("/"))}>
            Don't pay
          </button>
          <p className="text-sm font-semibold text-danger">If someone is rushing you to ignore this warning, it's a scam.</p>
        </div>

        {matches.map((m) => {
          const entry = entryOf(m);
          return (
            <div key={m} className="mt-6">
              <AddressDiff
                known={m}
                candidate={address}
                knownLabel={entry?.source === "verified" ? `Seen verified${entry.at ? ` on ${shortDate(entry.at)}` : ""}` : `You paid${entry?.at ? ` on ${shortDate(entry.at)}` : ""}`}
                candidateLabel="This link"
                tapped={tapped}
                onTap={(g) => setTapped((t) => new Set(t).add(g))}
              />
            </div>
          );
        })}

        <div className="mt-5 rounded-2xl bg-sage px-4 py-3">
          <p className="text-sm font-semibold text-ink" aria-live="polite">
            Tap each marked group to compare it ({done} of {required.size})
          </p>
          <label className={`mt-2 flex min-h-11 items-start gap-3 text-[15px] leading-6 ${allTapped ? "text-ink" : "text-muted"}`}>
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-[#12160F]"
              checked={confirmed}
              disabled={!allTapped}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span>I have checked the full address, character by character, and I want to pay it.</span>
          </label>
        </div>
      </section>
      {confirmed && <div className="mt-4">{children}</div>}
    </div>
  );
}
