import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";
import type { Address, Hex } from "viem";

import { claimText, dnsRecordValue, normalizeHandle, type Platform } from "../src/features/claim/claimText.js";
import { formatQor, noteHash, parseQor, paymentMemo, requestText } from "../src/features/pay-request/requestText.js";

const vectors = JSON.parse(readFileSync(new URL("../../contracts/test/vectors/texts.json", import.meta.url), "utf8")) as {
  claims: { registry: Address; platform: Platform; handle: string; owner: Address; nonce: string; expiry: string; text: string }[];
  pays: { payrequests: Address; payee: Address; amountUqor: string; note: string; noteHash: Hex; nonce: string; expiry: string; text: string }[];
};

describe("signed texts", () => {
  it.each(vectors.claims)("builds the claim text for $handle exactly as the shared vector", (v) => {
    const text = claimText({ ...v, nonce: BigInt(v.nonce), expiry: BigInt(v.expiry) });
    expect(text).toBe(v.text);
  });

  it.each(vectors.pays)("builds the request text for note '$note' exactly as the shared vector", (v) => {
    expect(noteHash(v.note)).toBe(v.noteHash);
    const text = requestText({ ...v, amountUqor: BigInt(v.amountUqor), nonce: BigInt(v.nonce), expiry: BigInt(v.expiry) });
    expect(text).toBe(v.text);
  });

  it("keeps the DNS value within one 255-character string", () => {
    const value = dnsRecordValue("0xFFfFfFffFFfffFFfFFfFFFFFffFFFffffFfFFFfF", 2n ** 64n - 1n);
    expect(value).toBe("cartouche-v1 0xffffffffffffffffffffffffffffffffffffffff 18446744073709551615");
    expect(value.length).toBeLessThanOrEqual(255);
  });
});

describe("handles", () => {
  it("lowercases and trims usernames and domains", () => {
    expect(normalizeHandle("  @Alice-Dev ")).toBe("alice-dev");
    expect(normalizeHandle("Example.COM.")).toBe("example.com");
    expect(normalizeHandle("a".repeat(100))).toBe("a".repeat(100));
  });

  it.each(["", "a".repeat(101), "alice|0x00", "al ice", "-alice", "alice/x", "ålice"])("refuses %j", (raw) => {
    expect(() => normalizeHandle(raw)).toThrow("Use letters, digits, dots and hyphens only");
  });
});

describe("amounts and memos", () => {
  it("converts QOR to uqor and back without rounding", () => {
    expect(parseQor("25")).toBe(25_000_000n);
    expect(parseQor("0.000001")).toBe(1n);
    expect(parseQor("1.5")).toBe(1_500_000n);
    expect(formatQor(25_500_000n)).toBe("25.5 QOR");
    expect(formatQor(1n)).toBe("0.000001 QOR");
  });

  it.each(["0", "0.0", "-1", "1.0000001", "abc", ""])("refuses the amount %j", (raw) => {
    expect(() => parseQor(raw)).toThrow();
  });

  it("names the contract and the request in the payment memo", () => {
    expect(paymentMemo("0xfb08182bAc1288773Fb7deAd62Df0Ce389244aa4", 7n)).toBe("cartouche:pay:0xfb08182bac1288773fb7dead62df0ce389244aa4:7");
  });
});
