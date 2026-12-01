import { useQueryClient } from "@tanstack/react-query";
import { nativeAddress } from "bowline";
import { BadgeCheck, ChevronDown, CircleX, CloudOff, LoaderCircle, RotateCw, TriangleExclamationPoint } from "lucide-react";
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { useAccount } from "wagmi";

import { cartoucheRegistryAddress } from "../chain/generated/contracts.js";
import { explorerAddressUrl, explorerTxUrl } from "../chain/rest.js";
import { checkRows, verdictOf, type Band, type Verdict } from "../features/check/checkRows.js";
import type { ClaimState, OnChainClaim, ProofResult } from "../features/check/claimState.js";
import { PLATFORM_GITHUB } from "../features/claim/claimText.js";
import { revokeClaim } from "../features/claim/publishClaim.js";
import { AddressFull } from "./AddressFull.js";
import { CheckList, CheckTrack } from "./CheckTrack.js";
import { Notice } from "./Notice.js";
import { actionErrorText } from "./loadError.js";
import { REFUSALS } from "./refusals.js";
import { Seal, type SealKind } from "./Seal.js";
import { ui } from "./styles.js";

export const BAND: Record<Band, { text: string; pill: string; edge: string }> = {
  verified: { text: "text-verified", pill: "bg-verified-tint text-verified", edge: "border-verified/40" },
  neutral: { text: "text-muted", pill: "bg-neutral-tint text-muted", edge: "border-line" },
  warning: { text: "text-warning", pill: "bg-warning-tint text-warning", edge: "border-warning/40" },
  danger: { text: "text-danger", pill: "bg-danger-tint text-danger", edge: "border-danger/40" },
};

export function VerdictIcon({ icon, className = "h-5 w-5" }: { icon: Verdict["icon"]; className?: string }) {
  const p = { "aria-hidden": true, className, strokeWidth: 2.25 } as const;
  if (icon === "verified") return <BadgeCheck {...p} />;
  if (icon === "attention") return <TriangleExclamationPoint {...p} />;
  if (icon === "invalid") return <CircleX {...p} />;
  if (icon === "offline") return <CloudOff {...p} />;
  return <LoaderCircle {...p} />;
}

/** `github.com/alice` or `example.com`: what a claim says the owner controls. */
export function claimSubject(claim: Pick<OnChainClaim, "platform" | "handle">): string {
  return claim.platform === PLATFORM_GITHUB ? `github.com/${claim.handle}` : claim.handle;
}

export function claimHandle(claim: Pick<OnChainClaim, "platform" | "handle">): string {
  return claim.platform === PLATFORM_GITHUB ? `@${claim.handle}` : claim.handle;
}

function sealKind(state: ClaimState | undefined, band: Band): SealKind {
  if (state?.verified) return "verified";
  if (band === "warning" && state?.status !== "conflict") return "attention";
  if (band === "neutral") return "checking";
  return "none";
}

/** Where the proof can be read by anyone: the owner's gists, or the DNS answer for the TXT record. */
function evidenceOf(claim: OnChainClaim) {
  return claim.platform === PLATFORM_GITHUB
    ? { href: `https://gist.github.com/${claim.handle}`, label: "gists" }
    : { href: `https://dns.google/resolve?name=_cartouche.${claim.handle}&type=TXT`, label: "DNS answer" };
}

/**
 * The Cartouche card: the name enclosed in a cartouche only when all five checks pass, the verdict
 * in words, the full address, and the five checks in the order `claimState()` runs them. `compact`
 * folds the checks behind a button; `hero` is the landing-page sample: compact, and the name is shown
 * only in the seal (the claim sentence is kept for screen readers); `demo` labels sample data that was
 * not read from the chain.
 */
export function CartoucheCard(props: {
  claim: OnChainClaim;
  state?: ClaimState;
  proof?: ProofResult;
  error?: unknown;
  onRecheck?: () => void;
  compact?: boolean;
  hero?: boolean;
  demo?: boolean;
}) {
  const { claim, state, proof, error, onRecheck, hero = false, demo = false } = props;
  const compact = hero || (props.compact ?? false);
  const { address } = useAccount();
  const queryClient = useQueryClient();
  const headingId = useId();
  const listId = useId();
  const [open, setOpen] = useState(!compact);
  const [confirming, setConfirming] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string; hash?: string }>();

  const verdict = verdictOf(state, error);
  const band = BAND[verdict.band];
  const rows = checkRows(claim, state, proof, error);
  const passed = rows.filter((r) => r.status === "pass").length;
  const subject = claimSubject(claim);
  const isOwner = !demo && address?.toLowerCase() === claim.owner.toLowerCase();
  const canRecheck = !demo && onRecheck && (state?.status === "proof-failed" || state?.status === "checking" || proof);
  const checking = state?.status === "checking" && !error;

  const revoke = async () => {
    setRevoking(true);
    try {
      const hash = await revokeClaim(claim.id);
      setMessage({ kind: "ok", text: "Claim revoked.", hash });
      setConfirming(false);
      await queryClient.invalidateQueries();
    } catch (e) {
      setMessage({ kind: "error", text: actionErrorText(e) });
    } finally {
      setRevoking(false);
    }
  };

  return (
    <article aria-labelledby={headingId} className={`relative my-4 overflow-hidden rounded-card border bg-card p-5 shadow-card sm:p-6 ${band.edge}`}>
      {demo && (
        <span className="absolute right-0 top-0 rounded-bl-2xl border-b border-l border-dashed border-ink/60 bg-paper px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-ink">
          Demo data, not on chain
        </span>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pr-1">
        <Seal label={claimHandle(claim)} kind={sealKind(state, verdict.band)} size={compact ? "md" : "lg"} />
        <p className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold ${band.pill}`}>
          <VerdictIcon icon={verdict.icon} className="h-[18px] w-[18px]" />
          {verdict.word}
        </p>
      </div>
      <p role="status" className="sr-only">
        {subject}: {verdict.word}
      </p>

      <h3 id={headingId} className={hero ? "sr-only" : "mt-4 text-[17px] font-semibold leading-6 text-ink"}>
        <span className="mono">{subject}</span> {state?.verified ? "controls this address" : "claims this address"}
        <span className="sr-only">: {verdict.word}</span>
      </h3>
      <div className={hero ? "mt-4" : "mt-2"}>
        <AddressFull address={claim.owner} copy={!compact} />
      </div>

      {verdict.reason && (
        <p className={`mt-4 rounded-2xl px-4 py-3 text-[15px] leading-6 ${band.pill.replace(/text-\S+/, "text-ink")}`}>
          <span className={`font-bold ${band.text}`}>{verdict.word}. </span>
          {verdict.reason}
        </p>
      )}

      <div className="mt-5 rounded-2xl bg-sage/70 px-4 py-4">
        <CheckTrack rows={rows} band={verdict.band} />
        {compact && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((o) => !o)}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-between rounded-xl px-1 text-sm font-semibold text-ink"
          >
            <span>
              {passed} of 5 checks passed
              {rows[4].checkedAt !== undefined && rows[4].status === "pass" ? " · checked just now" : ""}
            </span>
            <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        )}
        <div id={listId} hidden={!open} className="mt-4">
          <CheckList rows={rows} evidence={demo ? undefined : evidenceOf(claim)} />
        </div>
      </div>

      <p className="mt-4 text-sm leading-5 text-muted">
        {hero ? (
          "Proves control of the account, not that they're honest."
        ) : (
          <>
            Proves control of <span className="mono">{subject}</span>, not that they're honest.
          </>
        )}
      </p>

      <div className={`${hero ? "hidden" : "flex"} mt-4 flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-sm text-muted`}>
        <span>
          Claim #{claim.id.toString()}
          {cartoucheRegistryAddress && !demo && (
            <>
              {" "}
              ·{" "}
              <a className="font-semibold text-ink underline-offset-4 hover:underline" href={explorerAddressUrl(nativeAddress(cartoucheRegistryAddress))} target="_blank" rel="noreferrer">
                Registry ↗
              </a>
            </>
          )}
        </span>
        <span className="ml-auto flex flex-wrap gap-2">
          {canRecheck && (
            <button type="button" className={ui.quiet} disabled={checking} onClick={onRecheck}>
              <RotateCw aria-hidden="true" className="h-4 w-4" />
              {checking ? "Checking…" : "Check again now"}
            </button>
          )}
          {isOwner && (state?.status === "key-changed" || state?.status === "expired") && (
            <Link className={ui.quiet} to={`/claim?platform=${claim.platform === PLATFORM_GITHUB ? "github" : "domain"}&handle=${encodeURIComponent(claim.handle)}`}>
              Sign it again
            </Link>
          )}
          {isOwner && !claim.revoked && !confirming && (
            <button type="button" className={ui.quiet} onClick={() => setConfirming(true)}>
              Revoke
            </button>
          )}
        </span>
      </div>

      {confirming && (
        <div className="mt-3 rounded-2xl border border-danger/40 bg-danger-tint p-4">
          <p className="text-[15px] leading-6 text-ink">
            Revoke the claim <span className="mono">{subject}</span>? Checkers will see “{REFUSALS.claimRevoked}” This is one transaction.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={ui.danger} disabled={revoking} onClick={revoke}>
              {revoking ? "Waiting for QoreX…" : "Revoke claim"}
            </button>
            <button type="button" className={ui.secondary} disabled={revoking} onClick={() => setConfirming(false)}>
              Keep claim
            </button>
          </div>
        </div>
      )}
      {message && (
        <Notice kind={message.kind}>
          {message.text}{" "}
          {message.hash && (
            <a className={ui.link} href={explorerTxUrl(message.hash)} target="_blank" rel="noreferrer">
              View the transaction
            </a>
          )}
        </Notice>
      )}
    </article>
  );
}

/** A grey placeholder while the registry is being read: never red. */
export function CartoucheSkeleton({ label = "Reading the registry…" }: { label?: string }) {
  return (
    <div className="my-4 rounded-card border border-line bg-card p-5 shadow-soft sm:p-6" role="status">
      <div className="flex items-center gap-4">
        <span className="h-12 w-44 rounded-full border-2 border-dashed border-muted/60" aria-hidden="true" />
        <span className="inline-flex items-center gap-2 rounded-full bg-neutral-tint px-3 py-1.5 text-sm font-bold text-muted">
          <LoaderCircle aria-hidden="true" className="h-4 w-4" />
          {label}
        </span>
      </div>
      <div className="mt-5 space-y-2" aria-hidden="true">
        <div className="h-4 w-3/4 rounded-full bg-neutral-tint" />
        <div className="h-4 w-1/2 rounded-full bg-neutral-tint" />
      </div>
    </div>
  );
}
