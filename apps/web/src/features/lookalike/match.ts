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

/** How many hex characters two addresses share at the start and at the end, ignoring letter case. */
export function sharedEnds(a: string, b: string): { first: number; last: number } {
  const x = normalizeAddress(a).slice(2);
  const y = normalizeAddress(b).slice(2);
  let first = 0;
  while (first < 40 && x[first] === y[first]) first++;
  let last = 0;
  while (last < 40 - first && x[39 - last] === y[39 - last]) last++;
  return { first, last };
}

export interface DiffGroup {
  /** 0 to 9: which group of four hex characters. */
  index: number;
  known: string;
  candidate: string;
  /** Positions inside the group (0 to 3) whose characters differ. */
  differing: number[];
}

/**
 * Both addresses split into ten groups of four hex characters, aligned position by position, with
 * the characters that differ: what the look-alike comparison draws.
 */
export function diffGroups(known: string, candidate: string): DiffGroup[] {
  const k = normalizeAddress(known).slice(2);
  const c = normalizeAddress(candidate).slice(2);
  const marks = differingIndexes(known, candidate);
  return Array.from({ length: 10 }, (_, g) => ({
    index: g,
    known: k.slice(g * 4, g * 4 + 4),
    candidate: c.slice(g * 4, g * 4 + 4),
    differing: [0, 1, 2, 3].filter((j) => marks.has(g * 4 + j)),
  }));
}

/**
 * A made-up look-alike of `real` for the demo: the same first 3 and last 4 hex characters, every
 * character in between changed. It is generated, never a real attacker's address.
 */
export function demoLookalike(real: string): string {
  const hex = normalizeAddress(real).slice(2);
  const middle = hex
    .slice(PREFIX_CHARS, 40 - SUFFIX_CHARS)
    .split("")
    .map((ch) => ((parseInt(ch, 16) + 7) % 16).toString(16))
    .join("");
  return `0x${hex.slice(0, PREFIX_CHARS)}${middle}${hex.slice(40 - SUFFIX_CHARS)}`;
}
