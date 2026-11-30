import { normalizeAddress } from "./history.js";

/** How many hex characters at each end a look-alike shares with the real address. */
export const PREFIX_CHARS = 3;
export const SUFFIX_CHARS = 4;

/**
 * True when `candidate` shares the first 3 and last 4 of its 40 hex characters with `known` but
 * is a different address: the pattern of address-poisoning look-alikes.
 */
export function isLookalike(candidate: string, known: string): boolean {
  const a = normalizeAddress(candidate).slice(2);
  const b = normalizeAddress(known).slice(2);
  return a !== b && a.slice(0, PREFIX_CHARS) === b.slice(0, PREFIX_CHARS) && a.slice(-SUFFIX_CHARS) === b.slice(-SUFFIX_CHARS);
}

/** Every known address the candidate imitates, without duplicates. */
export function findLookalikes(candidate: string, known: readonly string[]): string[] {
  const hits = known.filter((k) => isLookalike(candidate, k)).map(normalizeAddress);
  return [...new Set(hits)];
}

/** Indexes (0 to 39) of the hex characters where two addresses differ, ignoring letter case. */
export function differingIndexes(a: string, b: string): Set<number> {
  const x = normalizeAddress(a).slice(2);
  const y = normalizeAddress(b).slice(2);
  const out = new Set<number>();
  for (let i = 0; i < 40; i++) if (x[i] !== y[i]) out.add(i);
  return out;
}
