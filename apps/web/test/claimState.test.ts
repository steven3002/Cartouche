import { describe, expect, it } from "vitest";
import { keccak256, type Hex } from "viem";

import { claimState, checkProof, VERIFIED_LABEL, type OnChainClaim, type ProofResult } from "../src/features/check/claimState.js";
import { cachedProof, proofWithCache, PROOF_TTL_MS, type ProofStore } from "../src/features/check/proofCache.js";

const KEY = keccak256("0x01");
const ROTATED = keccak256("0x02");
const NOW = 1_800_000_000n;
const REGISTRY = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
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
const live: ProofResult = { live: true, message: "found", checkedAt: 0 };
const gone: ProofResult = { live: false, message: "No public gist from @alice contains this claim's text now.", checkedAt: 0 };

describe("claimState", () => {
  it("shows the verified label only for an active claim with the current key and a live proof", () => {
    expect(claimState(claim, NOW, KEY, live)).toEqual({ status: "verified", verified: true, message: VERIFIED_LABEL });
    expect(VERIFIED_LABEL).toBe("Quantum-safe verified");
  });

  it("gives the plain reason for a revoked, expired or re-keyed claim, in that order", () => {
    expect(claimState({ ...claim, revoked: true, expiry: NOW }, NOW, ROTATED, live)).toMatchObject({
      status: "revoked",
      message: "The owner revoked this claim.",
    });
    expect(claimState({ ...claim, expiry: NOW }, NOW, ROTATED, live)).toMatchObject({ status: "expired", message: "This claim has expired." });
    expect(claimState(claim, NOW, ROTATED, live)).toMatchObject({
      status: "key-changed",
      message: "This claim was signed with an older key. Ask the owner to sign it again.",
    });
    expect(claimState(claim, NOW, null, live)).toMatchObject({ status: "key-changed", verified: false });
  });

  it("compares key hashes without regard to case", () => {
    expect(claimState(claim, NOW, KEY.toUpperCase().replace("0X", "0x") as Hex, live).verified).toBe(true);
  });

  it("is not verified while the proof is unchecked or gone", () => {
    expect(claimState(claim, NOW, KEY)).toMatchObject({ status: "checking", verified: false });
    expect(claimState(claim, NOW, KEY, gone)).toMatchObject({ status: "proof-failed", message: gone.message });
  });
});

describe("checkProof", () => {
  it("rebuilds the claim text and searches the handle's gists", async () => {
    const text = `cartouche-v1|claim|9800|${REGISTRY.toLowerCase()}|github|alice|${claim.owner.toLowerCase()}|7|${claim.expiry}`;
    const list = [{ id: "a", owner: { login: "alice" }, files: { "c.txt": { raw_url: "https://gist.githubusercontent.com/alice/a/raw/c.txt", size: 300 } } }];
    const fetchWith = (body: string) =>
      (async (url: string) => new Response(url.startsWith("https://api.github.com/") ? JSON.stringify(list) : body)) as typeof fetch;
    expect((await checkProof(claim, REGISTRY, fetchWith(text))).live).toBe(true);
    expect(await checkProof(claim, REGISTRY, fetchWith("deleted"))).toMatchObject({ live: false, message: gone.message });
  });

  it("checks a domain claim's TXT record", async () => {
    const domainClaim = { ...claim, platform: 1, handle: "example.com" };
    const record = `cartouche-v1 ${claim.owner.toLowerCase()} 7`;
    const fetchWith = (data: string) => (async () => new Response(JSON.stringify({ Status: 0, Answer: [{ type: 16, data }] }))) as typeof fetch;
    expect((await checkProof(domainClaim, REGISTRY, fetchWith(`"${record}"`))).live).toBe(true);
    expect(await checkProof(domainClaim, REGISTRY, fetchWith("other"))).toMatchObject({
      live: false,
      message: "The TXT record at _cartouche.example.com no longer matches this claim.",
    });
  });
});

describe("proofCache", () => {
  function memoryStore(): ProofStore {
    const map = new Map<string, string>();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
  }

  it("reuses an answer for 10 minutes, then checks again", async () => {
    const store = memoryStore();
    let calls = 0;
    const check = async () => {
      calls += 1;
      return { live: true, message: "found", checkedAt: Date.now() };
    };
    await proofWithCache(store, REGISTRY, claim, check);
    await proofWithCache(store, REGISTRY, claim, check);
    expect(calls).toBe(1);
    const saved = cachedProof(store, REGISTRY, claim)!;
    expect(cachedProof(store, REGISTRY, claim, saved.checkedAt + PROOF_TTL_MS)).toBeUndefined();
    await proofWithCache(store, REGISTRY, claim, check, { force: true });
    expect(calls).toBe(2);
  });
});
