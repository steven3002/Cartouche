import { approvalText } from "bowline";
import type { Address } from "viem";

import { Refusal, REFUSALS } from "../../ui/refusals.js";

export const APP_VERSION = "cartouche-v1";
export const PLATFORM_GITHUB = 0;
export const PLATFORM_DOMAIN = 1;
export type Platform = typeof PLATFORM_GITHUB | typeof PLATFORM_DOMAIN;
export const PLATFORM_NAMES = ["github", "domain"] as const;

/** A claim lasts 180 days from when it is signed. */
export const CLAIM_LIFETIME_SECONDS = 180n * 24n * 60n * 60n;

const HANDLE_RE = /^[a-z0-9](?:[a-z0-9.-]{0,98}[a-z0-9])?$/;

/**
 * Lowercases a GitHub username or domain and keeps it to the characters both can contain, so a
 * handle can never carry the `|` that separates the fields of a signed text.
 */
export function normalizeHandle(raw: string): string {
  const handle = raw.trim().replace(/^@/, "").replace(/\.$/, "").toLowerCase();
  if (!HANDLE_RE.test(handle)) throw new Refusal(REFUSALS.badHandle);
  return handle;
}

export interface ClaimFields {
  registry: Address;
  platform: Platform;
  handle: string;
  owner: Address;
  nonce: bigint;
  expiry: bigint;
}

/** The text the owner signs, byte for byte what `CartoucheRegistry.claimText` builds. */
export function claimText(f: ClaimFields): string {
  return approvalText(APP_VERSION, "claim", [f.registry, PLATFORM_NAMES[f.platform], f.handle, f.owner, f.nonce, f.expiry]);
}

/** The DNS name that holds a domain's proof. */
export function dnsRecordName(domain: string): string {
  return `_cartouche.${domain}`;
}

/** The TXT value a domain owner publishes: short enough for one 255-character DNS string. */
export function dnsRecordValue(owner: Address, nonce: bigint): string {
  return `${APP_VERSION} ${owner.toLowerCase()} ${nonce}`;
}

/** A random 64-bit nonce. */
export function newNonce(): bigint {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return bytes.reduce((acc, b) => (acc << 8n) | BigInt(b), 0n);
}

export function claimExpiry(nowSeconds: bigint): bigint {
  return nowSeconds + CLAIM_LIFETIME_SECONDS;
}
