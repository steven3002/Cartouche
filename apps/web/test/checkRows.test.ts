import { keccak256 } from "viem";
import { describe, expect, it } from "vitest";

import { checkedAgo, checkRows, verdictOf } from "../src/features/check/checkRows.js";
import { claimState, type OnChainClaim, type ProofResult } from "../src/features/check/claimState.js";
import { Refusal, REFUSALS } from "../src/ui/refusals.js";

const KEY = keccak256("0x01");
const NOW = 1_800_000_000n;
const claim: OnChainClaim = {
  id: 1n,
  owner: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
  platform: 0,
  handle: "alice",
  nonce: 7n,
  expiry: NOW + 100n,
  keyHash: KEY,
  publishedAt: NOW - 100n,
  revoked: false,
};
const live: ProofResult = { live: true, message: "Gist by @alice found", checkedAt: 5 };
const gone: ProofResult = { live: false, message: REFUSALS.gistProofGone("alice"), checkedAt: 5 };
const statuses = (rows: ReturnType<typeof checkRows>) => rows.map((r) => r.status);

describe("checkRows", () => {
  it("passes all five checks, in claimState's order, only for a verified claim", () => {
    const rows = checkRows(claim, claimState(claim, NOW, KEY, live), live);
    expect(rows.map((r) => r.key)).toEqual(["signed", "revoked", "expiry", "key", "proof"]);
    expect(statuses(rows)).toEqual(["pass", "pass", "pass", "pass", "pass"]);
    expect(rows[4]).toMatchObject({ label: "Gist by @alice found", checkedAt: 5 });
  });

  it("marks every row after the first failure as not checked", () => {
    expect(statuses(checkRows(claim, claimState({ ...claim, revoked: true }, NOW, KEY, live), live))).toEqual(["pass", "fail", "unchecked", "unchecked", "unchecked"]);
    expect(statuses(checkRows(claim, claimState({ ...claim, expiry: NOW }, NOW, KEY, live), live))).toEqual(["pass", "pass", "attention", "unchecked", "unchecked"]);
    expect(statuses(checkRows(claim, claimState(claim, NOW, keccak256("0x02"), live), live))).toEqual(["pass", "pass", "pass", "attention", "unchecked"]);
  });

  it("shows a removed proof as a failure with the refusal's words", () => {
    const rows = checkRows(claim, claimState(claim, NOW, KEY, gone), gone);
    expect(statuses(rows)).toEqual(["pass", "pass", "pass", "pass", "fail"]);
    expect(rows[4].label).toBe(REFUSALS.gistProofGone("alice"));
  });

  it("keeps a proof that is still being checked neutral, never failed", () => {
    expect(statuses(checkRows(claim, claimState(claim, NOW, KEY), undefined))).toEqual(["pass", "pass", "pass", "pass", "pending"]);
    expect(statuses(checkRows(claim, undefined, undefined))).toEqual(["pass", "pending", "pending", "pending", "pending"]);
  });

  it("says the proof couldn't be checked when the check itself failed", () => {
    const rows = checkRows({ ...claim, platform: 1, handle: "example.com" }, claimState(claim, NOW, KEY), undefined, new Refusal(REFUSALS.dnsUnavailable));
    expect(rows[4]).toMatchObject({ status: "unknown", label: "Couldn't check the DNS record right now" });
  });
});

describe("verdictOf", () => {
  it("grades the outcome: verified, neutral, needs attention, not valid", () => {
    expect(verdictOf(claimState(claim, NOW, KEY, live))).toMatchObject({ band: "verified", word: "Quantum-safe verified" });
    expect(verdictOf(claimState(claim, NOW, KEY))).toMatchObject({ band: "neutral" });
    expect(verdictOf(undefined)).toMatchObject({ band: "neutral" });
    expect(verdictOf(claimState({ ...claim, expiry: NOW }, NOW, KEY))).toMatchObject({ band: "warning", reason: REFUSALS.claimExpired });
    expect(verdictOf(claimState(claim, NOW, keccak256("0x02")))).toMatchObject({ band: "warning", reason: REFUSALS.keyChanged });
    expect(verdictOf(claimState(claim, NOW, KEY, gone))).toMatchObject({ band: "danger", word: "Not valid" });
    expect(verdictOf(claimState({ ...claim, revoked: true }, NOW, KEY))).toMatchObject({ band: "danger", reason: REFUSALS.claimRevoked });
  });

  it("keeps the handle-conflict warning's words and never calls it verified", () => {
    const v = verdictOf({ status: "conflict", verified: false, message: REFUSALS.handleConflict("@alice") });
    expect(v).toMatchObject({ band: "warning", reason: REFUSALS.handleConflict("@alice") });
    expect(v.band).not.toBe("verified");
  });

  it("explains a failed check in the refusal's words", () => {
    expect(verdictOf(claimState(claim, NOW, KEY), new Refusal(REFUSALS.githubLimit))).toMatchObject({ band: "neutral", reason: REFUSALS.githubLimit });
  });
});

describe("checkedAgo", () => {
  it("reads as recency", () => {
    expect(checkedAgo(1000, 30_000)).toBe("just now");
    expect(checkedAgo(0, 3 * 60_000)).toBe("3 min ago");
    expect(checkedAgo(0, 2 * 3_600_000)).toBe("2 h ago");
  });
});

describe("a claim whose reads failed", () => {
  it("says it couldn't be checked, in plain words, instead of loading for ever", () => {
    const failed = new TypeError("Failed to fetch");
    const v = verdictOf(undefined, failed);
    expect(v).toMatchObject({ band: "neutral", word: "Couldn't check right now", icon: "offline" });
    expect(v.reason).not.toContain("Failed to fetch");
    expect(checkRows(claim, undefined, undefined, failed).map((r) => r.status)).toEqual(["pass", "unknown", "unknown", "unknown", "unknown"]);
  });
});
