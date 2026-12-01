import { describe, expect, it } from "vitest";
import { keccak256 } from "viem";

import { claimState, type ClaimState, type OnChainClaim, type ProofResult } from "../src/features/check/claimState.js";
import { applyHandleConflicts, handleKey, handleLabel } from "../src/features/check/handleConflict.js";
import { memoFetch } from "../src/features/check/memoFetch.js";

const KEY = keccak256("0x01");
const NOW = 1_800_000_000n;
const ALICE = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const MALLORY = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const OTHER = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const live: ProofResult = { live: true, message: "found", checkedAt: 0 };
const gone: ProofResult = { live: false, message: "No public gist from @alice contains this claim's text now.", checkedAt: 0 };

function claim(id: number, owner: string, over: Partial<OnChainClaim> = {}): OnChainClaim {
  return { id: BigInt(id), owner: owner as OnChainClaim["owner"], platform: 0, handle: "alice", nonce: 1n, expiry: NOW + 100n, keyHash: KEY, publishedAt: NOW - 1n, revoked: false, ...over };
}
function settle(claims: OnChainClaim[], proofs: ProofResult[]): ClaimState[] {
  return claims.map((c, i) => claimState(c, NOW, KEY, proofs[i]));
}

describe("one handle, several verified owners", () => {
  it("leaves a single verified owner alone", () => {
    const claims = [claim(1, ALICE)];
    const out = applyHandleConflicts(claims, settle(claims, [live]));
    expect(out.conflicts).toEqual([]);
    expect(out.states[0]).toMatchObject({ status: "verified", verified: true });
  });

  it("shows nobody as verified when two different owners both have a live proof", () => {
    const claims = [claim(1, ALICE), claim(2, MALLORY)];
    const out = applyHandleConflicts(claims, settle(claims, [live, live]));
    expect(out.conflicts).toEqual([{ platform: 0, handle: "alice", owners: [ALICE, MALLORY] }]);
    for (const state of out.states) {
      expect(state.verified).toBe(false);
      expect(state.status).toBe("conflict");
      expect(state.message).toBe(
        "@alice proves more than one address, so the account may be shared or compromised. No address is shown as its verified owner. Confirm with the person which address is theirs before you pay.",
      );
    }
  });

  it("does not call two claims by the same owner a conflict", () => {
    const claims = [claim(1, ALICE), claim(2, ALICE.toLowerCase(), { nonce: 2n })];
    const out = applyHandleConflicts(claims, settle(claims, [live, live]));
    expect(out.conflicts).toEqual([]);
    expect(out.states.every((s) => s.verified)).toBe(true);
  });

  it("ignores another owner whose proof is gone, who is revoked or expired, or whose key changed", () => {
    const claims = [claim(1, ALICE), claim(2, MALLORY), claim(3, OTHER, { revoked: true }), claim(4, OTHER, { expiry: NOW }), claim(5, OTHER, { keyHash: keccak256("0x02") })];
    const out = applyHandleConflicts(claims, settle(claims, [live, gone, live, live, live]));
    expect(out.conflicts).toEqual([]);
    expect(out.states.map((s) => s.status)).toEqual(["verified", "proof-failed", "revoked", "expired", "key-changed"]);
  });

  it("keeps the reason of a claim that was not verified, even inside a conflict", () => {
    const claims = [claim(1, ALICE), claim(2, MALLORY), claim(3, OTHER, { revoked: true })];
    const out = applyHandleConflicts(claims, settle(claims, [live, live, live]));
    expect(out.states.map((s) => s.status)).toEqual(["conflict", "conflict", "revoked"]);
  });

  it("keeps other handles apart, and compares a handle without regard to case", () => {
    const claims = [claim(1, ALICE), claim(2, MALLORY, { handle: "bob" }), claim(3, OTHER, { handle: "ALICE" }), claim(4, MALLORY, { platform: 1 })];
    const out = applyHandleConflicts(claims, settle(claims, [live, live, live, live]));
    expect(out.conflicts.map((c) => [c.platform, c.handle.toLowerCase(), c.owners.length])).toEqual([[0, "alice", 2]]);
    expect(out.states.map((s) => s.status)).toEqual(["conflict", "verified", "conflict", "verified"]);
  });

  it("names a domain without an @", () => {
    expect(handleLabel(0, "alice")).toBe("@alice");
    expect(handleLabel(1, "example.com")).toBe("example.com");
    expect(handleKey({ platform: 1, handle: "Example.COM" })).toBe("1:example.com");
  });
});

describe("memoFetch", () => {
  function counting(status = 200) {
    const urls: string[] = [];
    const base = (async (input: string) => {
      urls.push(input);
      return new Response(`answer ${urls.length}`, { status });
    }) as unknown as typeof fetch;
    return { urls, base };
  }

  it("asks for the same address once inside 10 minutes, and again after", async () => {
    const { urls, base } = counting();
    let clock = 0;
    const f = memoFetch(base, 600_000, () => clock);
    expect(await (await f("https://api.github.com/users/alice/gists")).text()).toBe("answer 1");
    expect(await (await f("https://api.github.com/users/alice/gists")).text()).toBe("answer 1");
    await f("https://api.github.com/users/bob/gists");
    expect(urls).toHaveLength(2);
    clock = 600_000;
    expect(await (await f("https://api.github.com/users/alice/gists")).text()).toBe("answer 3");
  });

  it("forgets on request and never keeps a failed answer", async () => {
    const ok = counting();
    const f = memoFetch(ok.base, 600_000, () => 0);
    await f("https://x/a");
    f.forget();
    await f("https://x/a");
    expect(ok.urls).toHaveLength(2);
    const failing = counting(403);
    const g = memoFetch(failing.base, 600_000, () => 0);
    await g("https://x/a");
    await g("https://x/a");
    expect(failing.urls).toHaveLength(2);
  });
});
