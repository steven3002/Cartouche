import { keccak256, type Address, type Hex } from "viem";

import { REFUSALS } from "../../ui/refusals.js";
import { claimText, PLATFORM_GITHUB, type Platform } from "../claim/claimText.js";
import { hasClaimRecord, lookupClaimRecords } from "../claim/dnsTxt.js";
import { findClaimGist } from "../claim/githubGist.js";

/** A claim as `CartoucheRegistry.getClaim` returns it. */
export interface OnChainClaim {
  id: bigint;
  owner: Address;
  platform: number;
  handle: string;
  nonce: bigint;
  expiry: bigint;
  keyHash: Hex;
  publishedAt: bigint;
  revoked: boolean;
}

export interface ProofResult {
  live: boolean;
  message: string;
  checkedAt: number;
}

export type ClaimStatus = "verified" | "revoked" | "expired" | "key-changed" | "proof-failed" | "conflict" | "checking";

export interface ClaimState {
  status: ClaimStatus;
  verified: boolean;
  message: string;
}

export const VERIFIED_LABEL = "Quantum-safe verified";

/**
 * Decides what to show for a claim. Only an active claim, signed with the owner's current key, whose
 * proof was found just now counts as verified; anything else gets its plain reason.
 * `currentKeyHash` is null when the owner has no registered key any more.
 */
export function claimState(claim: OnChainClaim, nowSeconds: bigint, currentKeyHash: Hex | null, proof?: ProofResult): ClaimState {
  if (claim.revoked) return { status: "revoked", verified: false, message: REFUSALS.claimRevoked };
  if (claim.expiry <= nowSeconds) return { status: "expired", verified: false, message: REFUSALS.claimExpired };
  if (currentKeyHash === null || currentKeyHash.toLowerCase() !== claim.keyHash.toLowerCase()) {
    return { status: "key-changed", verified: false, message: REFUSALS.keyChanged };
  }
  if (!proof) return { status: "checking", verified: false, message: "Checking the proof…" };
  if (!proof.live) return { status: "proof-failed", verified: false, message: proof.message };
  return { status: "verified", verified: true, message: VERIFIED_LABEL };
}

/** The key hash the registry would store for a public key, to compare with a claim's `keyHash`. */
export function keyHashOf(pubkey: Hex): Hex {
  return keccak256(pubkey);
}

/** Re-checks a claim's gist or DNS record now. */
export async function checkProof(claim: OnChainClaim, registry: Address, fetchImpl: typeof fetch = fetch): Promise<ProofResult> {
  const checkedAt = Date.now();
  if (claim.platform === PLATFORM_GITHUB) {
    const text = claimText({
      registry,
      platform: claim.platform as Platform,
      handle: claim.handle,
      owner: claim.owner,
      nonce: claim.nonce,
      expiry: claim.expiry,
    });
    const found = await findClaimGist(claim.handle, text, fetchImpl);
    return found.ok
      ? { live: true, message: `Gist by @${claim.handle} found`, checkedAt }
      : { live: false, message: REFUSALS.gistProofGone(claim.handle), checkedAt };
  }
  const records = await lookupClaimRecords(claim.handle, fetchImpl);
  return hasClaimRecord(records, claim.owner, claim.nonce)
    ? { live: true, message: `TXT record at _cartouche.${claim.handle} found`, checkedAt }
    : { live: false, message: REFUSALS.dnsProofGone(claim.handle), checkedAt };
}
