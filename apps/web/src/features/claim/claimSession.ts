import type { Address, Hex } from "viem";

import type { ClaimFields, Platform } from "./claimText.js";

/**
 * The claim flow in progress, kept in sessionStorage so a refresh during the trip to GitHub or to
 * the DNS host does not lose the signature. The signature is not secret: it goes on chain anyway.
 */
export interface ClaimSession {
  step: "proof" | "ready";
  fields: ClaimFields;
  signature: Hex;
}

export interface SessionStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY = "cartouche:claim-flow";

export function saveClaimSession(store: SessionStore, session: ClaimSession): void {
  const { fields } = session;
  store.setItem(KEY, JSON.stringify({ ...session, fields: { ...fields, nonce: fields.nonce.toString(), expiry: fields.expiry.toString() } }));
}

/** The saved flow, only if it belongs to `owner` and has not expired; anything else is dropped. */
export function loadClaimSession(store: SessionStore, owner: Address | undefined, nowSeconds: bigint): ClaimSession | undefined {
  try {
    const raw = JSON.parse(store.getItem(KEY) ?? "null") as {
      step: ClaimSession["step"];
      signature: Hex;
      fields: Omit<ClaimFields, "nonce" | "expiry"> & { nonce: string; expiry: string };
    } | null;
    if (!raw || !owner || (raw.step !== "proof" && raw.step !== "ready") || typeof raw.signature !== "string") return undefined;
    const fields: ClaimFields = { ...raw.fields, platform: raw.fields.platform as Platform, nonce: BigInt(raw.fields.nonce), expiry: BigInt(raw.fields.expiry) };
    if (fields.owner.toLowerCase() !== owner.toLowerCase() || fields.expiry <= nowSeconds) return undefined;
    return { step: raw.step, fields, signature: raw.signature };
  } catch {
    return undefined;
  }
}

export function clearClaimSession(store: SessionStore): void {
  store.removeItem(KEY);
}
