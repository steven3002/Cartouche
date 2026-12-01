import { describe, expect, it } from "vitest";

import { demoLookalike, diffGroups, findLookalikes, isLookalike } from "../src/features/lookalike/match.js";

const ALICE = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const FAKE = "0x709aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa79c8";

describe("diffGroups", () => {
  it("aligns both addresses in ten groups of four, lowercased", () => {
    const groups = diffGroups(ALICE, FAKE);
    expect(groups).toHaveLength(10);
    expect(groups.map((g) => g.known).join("")).toBe(ALICE.slice(2).toLowerCase());
    expect(groups.map((g) => g.candidate).join("")).toBe(FAKE.slice(2));
  });

  it("marks exactly the differing characters, inside their group", () => {
    const groups = diffGroups(ALICE, FAKE);
    // 7099 vs 709a: only the 4th character differs; the copied last group 79c8 is the same.
    expect(groups[0].differing).toEqual([3]);
    expect(groups[9].differing).toEqual([]);
    const total = groups.reduce((n, g) => n + g.differing.length, 0);
    const expected = [...ALICE.slice(2).toLowerCase()].filter((ch, i) => ch !== FAKE[i + 2]).length;
    expect(total).toBe(expected);
  });

  it("finds no difference between an address and itself, whatever the letter case", () => {
    expect(diffGroups(ALICE, ALICE.toLowerCase()).every((g) => g.differing.length === 0)).toBe(true);
  });
});

describe("demoLookalike", () => {
  it("copies the first 3 and last 4 characters and changes every one in between", () => {
    const fake = demoLookalike(ALICE);
    expect(isLookalike(fake, ALICE)).toBe(true);
    expect(findLookalikes(fake, [ALICE])).toHaveLength(1);
    const groups = diffGroups(ALICE, fake);
    expect(groups.reduce((n, g) => n + g.differing.length, 0)).toBe(40 - 3 - 4);
  });
});
