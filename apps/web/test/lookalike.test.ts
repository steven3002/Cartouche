import { nativeAddress } from "bowline";
import { describe, expect, it } from "vitest";

import { groupBech32, groupHex } from "../src/ui/AddressFull.js";
import { knownAddresses, normalizeAddress, rememberAddress, rememberVerified, type HistoryStore } from "../src/features/lookalike/history.js";
import { differingIndexes, findLookalikes, isLookalike, sharedEnds } from "../src/features/lookalike/match.js";

const ALICE = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
// Same first 3 (709) and last 4 (79c8) hex characters, different middle: a hand-made look-alike.
const FAKE = "0x709aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa79c8";
const UNRELATED = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";

function memoryStore(): HistoryStore {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}

describe("shared ends, as the comparison reports them", () => {
  it("counts the characters two addresses really share at each end, ignoring case", () => {
    expect(sharedEnds(ALICE, FAKE)).toEqual({ first: 3, last: 4 });
    expect(sharedEnds("0x7a3f1e0944bd9c0e61f2aa380d57b2e41c6a9c21", "0x7A3FD8C207AAF9133B6DE4C059A17F22C0D89C21")).toEqual({ first: 4, last: 4 });
  });

  it("reports nothing shared for unrelated addresses, and never counts a character twice", () => {
    expect(sharedEnds(ALICE, UNRELATED)).toEqual({ first: 0, last: 0 });
    expect(sharedEnds(ALICE, ALICE)).toEqual({ first: 40, last: 0 });
  });
});

describe("the first-3 and last-4 rule", () => {
  it("flags a different address that shares the first 3 and last 4 hex characters", () => {
    expect(isLookalike(FAKE, ALICE)).toBe(true);
    expect(findLookalikes(FAKE, [UNRELATED, ALICE, ALICE.toLowerCase()])).toEqual([ALICE.toLowerCase()]);
  });

  it("never flags the same address, in either case or in its qor1 form", () => {
    expect(isLookalike(ALICE.toLowerCase(), ALICE)).toBe(false);
    expect(isLookalike(nativeAddress(ALICE), ALICE)).toBe(false);
  });

  it("does not flag an unrelated address, or one that matches only one end", () => {
    expect(isLookalike(UNRELATED, ALICE)).toBe(false);
    expect(isLookalike("0x709aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0000", ALICE)).toBe(false);
    expect(isLookalike("0x000aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa79c8", ALICE)).toBe(false);
    expect(isLookalike("0x70aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa79c8", ALICE)).toBe(false);
  });

  it("compares a qor1 look-alike with a 0x known address", () => {
    expect(isLookalike(nativeAddress(FAKE), ALICE)).toBe(true);
  });

  it("marks exactly the characters that differ", () => {
    const marks = differingIndexes(FAKE, ALICE);
    expect(marks.has(0) || marks.has(1) || marks.has(2)).toBe(false);
    expect(marks.has(36) || marks.has(37) || marks.has(38) || marks.has(39)).toBe(false);
    expect(marks.size).toBeGreaterThan(0);
  });
});

describe("full addresses", () => {
  it("groups every character in fours, never shortening", () => {
    expect(groupHex(ALICE)).toBe("0x 7099 7970 C518 12dc 3A01 0C7d 01b5 0e0d 17dc 79C8");
    const q = nativeAddress(ALICE);
    expect(groupBech32(q).replace(/ /g, "")).toBe(q);
  });
});

describe("history", () => {
  it("remembers paid and verified addresses in lowercase 0x form, newest first, without duplicates", () => {
    const store = memoryStore();
    rememberAddress(nativeAddress(ALICE), "paid", store, 1);
    rememberVerified(UNRELATED, store);
    rememberAddress(ALICE, "paid", store, 3);
    const known = knownAddresses(store);
    expect(known.map((k) => [k.address, k.source])).toEqual([
      [ALICE.toLowerCase(), "paid"],
      [UNRELATED.toLowerCase(), "verified"],
    ]);
    expect(findLookalikes(FAKE, known.map((k) => k.address))).toEqual([ALICE.toLowerCase()]);
  });

  it("survives a damaged store", () => {
    const store = memoryStore();
    store.setItem("cartouche:known-addresses", "{not json");
    expect(knownAddresses(store)).toEqual([]);
    expect(normalizeAddress(ALICE)).toBe(ALICE.toLowerCase());
  });
});
