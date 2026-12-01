import { describeError } from "../../ui/loadError.js";
import { PLATFORM_GITHUB } from "../claim/claimText.js";
import type { ClaimState, OnChainClaim, ProofResult } from "./claimState.js";

/**
 * The five checks of the Cartouche card, in `claimState()`'s order. `claimState()` stops at the
 * first check that fails, so every row after a failure is "unchecked": the card never shows a check
 * the code did not run.
 */
export type RowStatus = "pass" | "fail" | "attention" | "pending" | "unknown" | "unchecked";

export interface CheckRow {
  key: "signed" | "revoked" | "expiry" | "key" | "proof";
  status: RowStatus;
  label: string;
  /** When the row's fact was last checked (the proof row only). */
  checkedAt?: number;
}

/** The colour band of a verdict: green is used for a verified identity only. */
export type Band = "verified" | "neutral" | "warning" | "danger";

export interface Verdict {
  band: Band;
  word: string;
  /** The plain reason, shown under the verdict when the claim is not verified. */
  reason?: string;
  icon: "verified" | "checking" | "offline" | "attention" | "invalid";
}

export function formatDate(seconds: bigint | number): string {
  return new Date(Number(seconds) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** "just now", "3 min ago", "2 h ago": how long ago a live check ran. */
export function checkedAgo(at: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  return formatDate(Math.floor(at / 1000));
}

const ORDER: CheckRow["key"][] = ["signed", "revoked", "expiry", "key", "proof"];

/** Short names, for the track under the seal and for rows that were not checked. */
export const SHORT: Record<CheckRow["key"], string> = {
  signed: "Signed on chain",
  revoked: "Not revoked",
  expiry: "Not expired",
  key: "Same key",
  proof: "Proof found now",
};

/** Which row a settled state stopped at, or -1 when every check ran. */
function failedAt(status: ClaimState["status"]): number {
  switch (status) {
    case "revoked":
      return 1;
    case "expired":
      return 2;
    case "key-changed":
      return 3;
    case "proof-failed":
      return 4;
    default:
      return -1;
  }
}

export function checkRows(claim: OnChainClaim, state: ClaimState | undefined, proof: ProofResult | undefined, error?: unknown): CheckRow[] {
  const github = claim.platform === PLATFORM_GITHUB;
  const where = github ? "gist" : "DNS record";
  const passLabels: Record<CheckRow["key"], string> = {
    signed: `Signed with ML-DSA-87 and checked on chain, ${formatDate(claim.publishedAt)}`,
    revoked: "Not revoked",
    expiry: `Valid until ${formatDate(claim.expiry)}`,
    key: "Same post-quantum key as when signed",
    proof: proof?.live ? proof.message : github ? `Public gist by @${claim.handle} found` : `TXT record at _cartouche.${claim.handle} found`,
  };
  const failLabels: Partial<Record<CheckRow["key"], string>> = {
    revoked: "Revoked by the owner",
    expiry: `Expired on ${formatDate(claim.expiry)}`,
    key: "Signed with an older key",
    proof: proof?.message ?? `The ${where} was not found`,
  };

  // The claim itself has loaded, so its signature passed pqcVerify when it was stored.
  if (!state)
    return ORDER.map((key, i) =>
      i === 0
        ? { key, status: "pass", label: passLabels.signed }
        : error
          ? { key, status: "unknown", label: `${SHORT[key]}: couldn't check right now` }
          : { key, status: "pending", label: pendingLabel(key, where) },
    );

  const stop = failedAt(state.status);
  return ORDER.map((key, i): CheckRow => {
    if (stop >= 0 && i > stop) return { key, status: "unchecked", label: `${SHORT[key]}: not checked, because an earlier check failed` };
    if (i === stop) {
      const attention = state.status === "expired" || state.status === "key-changed";
      return { key, status: attention ? "attention" : "fail", label: failLabels[key] ?? passLabels[key], checkedAt: key === "proof" ? proof?.checkedAt : undefined };
    }
    if (key === "proof" && state.status === "checking") {
      return error ? { key, status: "unknown", label: `Couldn't check the ${where} right now` } : { key, status: "pending", label: pendingLabel(key, where) };
    }
    return { key, status: "pass", label: passLabels[key], checkedAt: key === "proof" ? proof?.checkedAt : undefined };
  });
}

function pendingLabel(key: CheckRow["key"], where: string): string {
  return key === "proof" ? `Checking the ${where}…` : "Reading the registry…";
}

/** Why a check couldn't run, in plain words: never a raw message, never a verdict on the claim. */
function couldNotCheck(error: unknown): string {
  const d = describeError(error);
  return d.kind === "unavailable" ? "The check couldn't reach the network just now, so this claim isn't judged either way. Try again in a minute." : d.text;
}

export function verdictOf(state: ClaimState | undefined, error?: unknown): Verdict {
  if (!state && error) return { band: "neutral", word: "Couldn't check right now", reason: couldNotCheck(error), icon: "offline" };
  if (!state) return { band: "neutral", word: "Reading the registry…", icon: "checking" };
  switch (state.status) {
    case "verified":
      return { band: "verified", word: state.message, icon: "verified" };
    case "checking":
      return error
        ? { band: "neutral", word: "Couldn't check right now", reason: couldNotCheck(error), icon: "offline" }
        : { band: "neutral", word: "Checking the proof…", icon: "checking" };
    case "key-changed":
    case "expired":
      return { band: "warning", word: "Needs attention", reason: state.message, icon: "attention" };
    case "conflict":
      return { band: "warning", word: "Not shown as verified", reason: state.message, icon: "attention" };
    default:
      return { band: "danger", word: "Not valid", reason: state.message, icon: "invalid" };
  }
}
