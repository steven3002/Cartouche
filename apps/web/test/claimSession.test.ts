import { describe, expect, it } from "vitest";

import { clearClaimSession, loadClaimSession, saveClaimSession, type SessionStore } from "../src/features/claim/claimSession.js";
import type { ClaimFields } from "../src/features/claim/claimText.js";

function memory(): SessionStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

const OWNER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const fields: ClaimFields = {
  registry: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  platform: 0,
  handle: "alice",
  owner: OWNER,
  nonce: 18_446_744_073_709_551_615n,
  expiry: 2_000_000_000n,
};

describe("claim session", () => {
  it("survives a reload with the nonce and expiry intact", () => {
    const store = memory();
    saveClaimSession(store, { step: "proof", fields, signature: "0xabcd" });
    expect(loadClaimSession(store, OWNER, 1_900_000_000n)).toEqual({ step: "proof", fields, signature: "0xabcd" });
  });

  it("is dropped for another account, after expiry, or once cleared", () => {
    const store = memory();
    saveClaimSession(store, { step: "ready", fields, signature: "0xabcd" });
    expect(loadClaimSession(store, "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", 1_900_000_000n)).toBeUndefined();
    expect(loadClaimSession(store, undefined, 1_900_000_000n)).toBeUndefined();
    expect(loadClaimSession(store, OWNER, 2_000_000_000n)).toBeUndefined();
    clearClaimSession(store);
    expect(loadClaimSession(store, OWNER, 1_900_000_000n)).toBeUndefined();
  });

  it("ignores damaged data", () => {
    const store = memory();
    store.setItem("cartouche:claim-flow", "{not json");
    expect(loadClaimSession(store, OWNER, 0n)).toBeUndefined();
  });
});
