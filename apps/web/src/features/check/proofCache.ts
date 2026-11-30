import type { Address } from "viem";

import type { OnChainClaim, ProofResult } from "./claimState.js";

/** Proof checks are kept for 10 minutes: GitHub allows 60 unauthenticated API requests an hour. */
export const PROOF_TTL_MS = 10 * 60 * 1000;
const PREFIX = "cartouche:proof:";

export interface ProofStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function keyFor(registry: Address, claim: OnChainClaim): string {
  return `${PREFIX}${registry.toLowerCase()}:${claim.id}`;
}

export function cachedProof(store: ProofStore, registry: Address, claim: OnChainClaim, now = Date.now()): ProofResult | undefined {
  const raw = store.getItem(keyFor(registry, claim));
  if (!raw) return undefined;
  try {
    const proof = JSON.parse(raw) as ProofResult;
    return now - proof.checkedAt < PROOF_TTL_MS ? proof : undefined;
  } catch {
    return undefined;
  }
}

export function rememberProof(store: ProofStore, registry: Address, claim: OnChainClaim, proof: ProofResult): void {
  store.setItem(keyFor(registry, claim), JSON.stringify(proof));
}

/** Returns the cached answer when it is under 10 minutes old, otherwise checks again and caches it. */
export async function proofWithCache(
  store: ProofStore,
  registry: Address,
  claim: OnChainClaim,
  check: () => Promise<ProofResult>,
  options: { force?: boolean } = {},
): Promise<ProofResult> {
  const hit = options.force ? undefined : cachedProof(store, registry, claim);
  if (hit) return hit;
  const fresh = await check();
  rememberProof(store, registry, claim, fresh);
  return fresh;
}
