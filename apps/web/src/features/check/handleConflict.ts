import type { Address } from "viem";

import { REFUSALS } from "../../ui/refusals.js";
import { PLATFORM_GITHUB } from "../claim/claimText.js";
import type { ClaimState, OnChainClaim } from "./claimState.js";

/** A GitHub username or domain that has a live proof for two or more different owner addresses. */
export interface HandleConflict {
  platform: number;
  handle: string;
  owners: Address[];
}

/** Groups claims that name the same handle on the same platform; handles compare without regard to case. */
export function handleKey(claim: Pick<OnChainClaim, "platform" | "handle">): string {
  return `${claim.platform}:${claim.handle.toLowerCase()}`;
}

/** How a handle reads in messages: `@alice` for GitHub, the bare name for a domain. */
export function handleLabel(platform: number, handle: string): string {
  return platform === PLATFORM_GITHUB ? `@${handle}` : handle;
}

/**
 * Looks at the settled state of every claim for a handle. When live proofs exist for two or more
 * different owner addresses, none of them may be shown as the verified identity: those claims become
 * a conflict, and the owners are listed so the warning can name them. Claims that are not verified keep
 * their own reason.
 */
export function applyHandleConflicts(
  claims: readonly OnChainClaim[],
  states: readonly ClaimState[],
): { states: ClaimState[]; conflicts: HandleConflict[] } {
  const owners = new Map<string, Map<string, Address>>();
  claims.forEach((claim, i) => {
    if (!states[i].verified) return;
    const key = handleKey(claim);
    const group = owners.get(key) ?? new Map<string, Address>();
    group.set(claim.owner.toLowerCase(), claim.owner);
    owners.set(key, group);
  });

  const conflicts: HandleConflict[] = [];
  const conflicted = new Set<string>();
  claims.forEach((claim) => {
    const key = handleKey(claim);
    const group = owners.get(key);
    if (!group || group.size < 2 || conflicted.has(key)) return;
    conflicted.add(key);
    conflicts.push({ platform: claim.platform, handle: claim.handle, owners: [...group.values()] });
  });

  const next = claims.map((claim, i): ClaimState => {
    if (!states[i].verified || !conflicted.has(handleKey(claim))) return states[i];
    return { status: "conflict", verified: false, message: REFUSALS.handleConflict(handleLabel(claim.platform, claim.handle)) };
  });
  return { states: next, conflicts };
}
