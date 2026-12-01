import { useQuery } from "@tanstack/react-query";
import { FlaskConical, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Address } from "viem";

import { cartoucheRegistryAddress } from "../../chain/generated/contracts.js";
import { CartoucheSkeleton } from "../../ui/CartoucheCard.js";
import { Notice } from "../../ui/Notice.js";
import { describeError } from "../../ui/loadError.js";
import { ui } from "../../ui/styles.js";
import { claimsForHandle } from "../check/registryReads.js";
import { useClaimStates } from "../check/useClaimStates.js";
import { SAMPLE_HANDLE } from "../landing/LandingPage.js";
import { LookalikeGate } from "../lookalike/LookalikeGate.js";
import { demoLookalike } from "../lookalike/match.js";
import { PLATFORM_GITHUB } from "../claim/claimText.js";

/** Used only when no verified address can be read: a fixed demo address, labelled as such. */
const FALLBACK = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

/**
 * The judge's demo of the look-alike guard: the real gate, fed a real verified address from the
 * registry and a generated copy of its ends. No wallet, no payment: nothing is sent.
 */
export function DemoPage() {
  const claims = useQuery({
    queryKey: ["handle-claims", PLATFORM_GITHUB, SAMPLE_HANDLE],
    queryFn: () => claimsForHandle(PLATFORM_GITHUB, SAMPLE_HANDLE),
    enabled: Boolean(cartoucheRegistryAddress),
  });
  const { states } = useClaimStates(claims.data ?? [], (cartoucheRegistryAddress ?? FALLBACK) as Address);
  const settled = claims.data !== undefined && states.every((s) => s !== undefined && s.status !== "checking");
  const verifiedIndex = states.findIndex((s) => s?.verified);
  const real = verifiedIndex >= 0 && claims.data ? claims.data[verifiedIndex].owner : settled || claims.error || !cartoucheRegistryAddress ? FALLBACK : undefined;
  const fromChain = verifiedIndex >= 0;
  const fake = useMemo(() => (real ? demoLookalike(real) : undefined), [real]);
  const [round, setRound] = useState(0);
  const [outcome, setOutcome] = useState<"refused" | "overridden">();

  return (
    <section className={ui.page} aria-labelledby="demo-title">
      <div className="flex gap-3 rounded-2xl border-2 border-dashed border-ink/60 bg-card px-4 py-3">
        <FlaskConical aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
        <p className="text-[15px] leading-6 text-ink">
          <strong className="font-bold uppercase tracking-wide">Demo · Nothing is sent.</strong> The second address was generated to copy the first one's ends.
        </p>
      </div>
      <h1 id="demo-title" className={`${ui.h1} mt-8`}>
        The look-alike guard
      </h1>
      <p className="mt-4 text-[17px] leading-7 text-ink/85">
        Imagine you checked {fromChain ? <span className="mono">@{SAMPLE_HANDLE}</span> : "someone"} here before and saw them verified, and now a link asks you to pay an address
        that starts and ends the same way. This is the block a payer sees, built from the same component as the real pay page.
      </p>
      <p className="mt-2 text-sm text-muted">
        {fromChain
          ? `The known address is @${SAMPLE_HANDLE}'s, verified on testnet as this page loaded.`
          : real
            ? "No verified address could be read just now, so the known address is a fixed demo address."
            : "Reading a verified address from the registry…"}
      </p>
      {claims.error ? <Notice kind="info">{describeError(claims.error).text} The demo works without it.</Notice> : null}

      <div className="mt-8">
        {!real || !fake ? (
          <CartoucheSkeleton label="Reading a verified address…" />
        ) : outcome === "refused" ? (
          <div className={`${ui.card} p-6`} role="status">
            <h2 className="text-2xl font-bold text-ink">You didn't pay. That was the right call.</h2>
            <p className="mt-2 text-[15px] leading-6 text-muted">
              On the real pay page, “Don't pay” leaves the request unpaid and takes you home. Ask the person for their address through another channel.
            </p>
            <button
              type="button"
              className={`${ui.secondary} mt-5`}
              onClick={() => {
                setOutcome(undefined);
                setRound((r) => r + 1);
              }}
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              Try it again
            </button>
          </div>
        ) : (
          <LookalikeGate
            key={round}
            address={fake}
            known={[real]}
            history={[{ address: real.toLowerCase(), source: fromChain ? "verified" : "paid", at: Date.now() }]}
            onDontPay={() => setOutcome("refused")}
          >
            <div className={`${ui.card} p-6`}>
              <p className="text-[15px] leading-6 text-ink">
                On a real pay request the Pay button would appear here, labelled with the amount and this address. In this demo nothing can be sent.
              </p>
              <button
                type="button"
                className={`${ui.secondary} mt-4`}
                onClick={() => {
                  setOutcome(undefined);
                  setRound((r) => r + 1);
                }}
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                Start the demo again
              </button>
            </div>
          </LookalikeGate>
        )}
      </div>

      <p className="mt-10 text-[15px] text-muted">
        The guard fires only when an address shares its first 3 and last 4 characters with one you have paid or seen verified, so a first payment to a
        new address is never blocked.{" "}
        <Link className={ui.link} to="/">
          Back to the start
        </Link>
      </p>
    </section>
  );
}
