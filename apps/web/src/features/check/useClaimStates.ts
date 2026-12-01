import { useQueries } from "@tanstack/react-query";
import type { Address } from "viem";

import { memoFetch } from "./memoFetch.js";
import { checkProof, claimState, type ClaimState, type OnChainClaim, type ProofResult } from "./claimState.js";
import { applyHandleConflicts, type HandleConflict } from "./handleConflict.js";
import { proofWithCache } from "./proofCache.js";
import { currentKeyHash } from "./registryReads.js";

const proofFetch = memoFetch();

export interface ClaimStates {
  states: (ClaimState | undefined)[];
  proofs: (ProofResult | undefined)[];
  conflicts: HandleConflict[];
  errors: (unknown | undefined)[];
  recheck: (index: number) => Promise<void>;
}

/**
 * Settles every claim in `claims`, which must be all the claims for the handles being shown. A claim
 * that would be verified stays "Checking…" until every claim in the list has settled, because another
 * owner's live proof for the same handle turns all of them into a conflict.
 */
export function useClaimStates(claims: readonly OnChainClaim[], registry: Address): ClaimStates {
  const now = BigInt(Math.floor(Date.now() / 1000));
  const owners = [...new Set(claims.map((c) => c.owner.toLowerCase()))];
  const keys = useQueries({
    queries: owners.map((owner) => ({ queryKey: ["key", owner], queryFn: () => currentKeyHash(owner as Address) })),
  });
  const keyOf = (claim: OnChainClaim) => keys[owners.indexOf(claim.owner.toLowerCase())];

  const needsProof = claims.map((claim) => {
    const key = keyOf(claim);
    return key.data !== undefined && claimState(claim, now, key.data).status === "checking";
  });
  const proofs = useQueries({
    queries: claims.map((claim, i) => ({
      queryKey: ["proof", registry, claim.id.toString()],
      queryFn: () => proofWithCache(localStorage, registry, claim, () => checkProof(claim, registry, proofFetch)),
      enabled: needsProof[i],
    })),
  });

  const first = claims.map((claim, i) => {
    const key = keyOf(claim);
    return key.data === undefined ? undefined : claimState(claim, now, key.data, proofs[i].data);
  });
  const settled = first.every((s) => s !== undefined && s.status !== "checking");
  const held = first.map((s) => (s?.verified && !settled ? { status: "checking" as const, verified: false, message: "Checking the proof…" } : s));
  const resolved = settled ? applyHandleConflicts(claims, first as ClaimState[]) : undefined;

  return {
    states: resolved ? resolved.states : held,
    proofs: proofs.map((p) => p.data),
    conflicts: resolved?.conflicts ?? [],
    errors: claims.map((c, i) => keyOf(c).error ?? proofs[i].error ?? undefined),
    recheck: async (index) => {
      proofFetch.forget();
      localStorage.removeItem(`cartouche:proof:${registry.toLowerCase()}:${claims[index].id}`);
      await proofs[index].refetch();
    },
  };
}
