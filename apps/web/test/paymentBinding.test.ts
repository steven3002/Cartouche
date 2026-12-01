import { describe, expect, it } from "vitest";

import { creationBlockOf, findCreationBlock, type BlockReader } from "../src/features/payment/creationBlock.js";
import { LEGACY_MEMO, acceptedMemos, legacyPaymentMemo } from "../src/features/payment/memos.js";
import { paidState, type PaidState } from "../src/features/payment/paidState.js";
import type { Payment } from "../src/features/payment/paidStatus.js";

const CURRENT = "0xfb08182bAc1288773Fb7deAd62Df0Ce389244aa4";
const REDEPLOYED = "0x1111111111111111111111111111111111111111";

describe("which memos count for a request", () => {
  it("accepts the contract's own memo for every request", () => {
    expect(acceptedMemos(REDEPLOYED, 1n)).toEqual([`cartouche:pay:${REDEPLOYED}:1`]);
    expect(acceptedMemos(CURRENT, 3n)).toEqual([`cartouche:pay:${CURRENT.toLowerCase()}:3`]);
  });

  it("accepts the older memo only for the first requests of the deployment that used it", () => {
    expect(LEGACY_MEMO.maxRequestId).toBe(2n);
    expect(acceptedMemos(CURRENT, 1n)).toContain("cartouche:pay:1");
    expect(acceptedMemos(CURRENT.toLowerCase() as typeof CURRENT, 2n)).toContain("cartouche:pay:2");
    expect(acceptedMemos(CURRENT, 3n)).not.toContain("cartouche:pay:3");
    expect(acceptedMemos(CURRENT, 0n)).not.toContain("cartouche:pay:0");
    expect(acceptedMemos(REDEPLOYED, 1n)).not.toContain("cartouche:pay:1");
    expect(legacyPaymentMemo(2n)).toBe("cartouche:pay:2");
  });
});

/** Block n has timestamp floor(n / perSecond) + 1000, so several blocks can share a second. */
function chain(latest: bigint, perSecond: bigint, createdIn?: bigint) {
  let timestamps = 0;
  const reader: BlockReader = {
    latestBlock: async () => latest,
    blockTimestamp: async (n) => {
      timestamps += 1;
      if (n < 1n || n > latest) throw new Error("no such block");
      return n / perSecond + 1000n;
    },
    requestCreatedBlock: async (from, to) => {
      if (to > latest) throw new Error("invalid block range params");
      return createdIn !== undefined && createdIn >= from && createdIn <= to ? createdIn : undefined;
    },
  };
  return { reader, calls: () => timestamps };
}

describe("findCreationBlock", () => {
  it("finds the block whose timestamp is the request's createdAt", async () => {
    const { reader } = chain(11_090_000n, 1n);
    expect(await findCreationBlock(reader, 11_065_047n / 1n + 1000n)).toBe(11_065_047n);
  });

  it("reads the creation event to pick the exact block among blocks sharing a second", async () => {
    const { reader } = chain(50_000n, 3n, 30_001n);
    const createdAt = 30_001n / 3n + 1000n;
    expect(await findCreationBlock(reader, createdAt)).toBe(30_001n);
    const noEvent = chain(50_000n, 3n);
    expect(await findCreationBlock(noEvent.reader, createdAt)).toBe(30_000n);
  });

  it("finds an old block, the first block and the latest block without searching every block", async () => {
    const old = chain(11_090_000n, 1n);
    expect(await findCreationBlock(old.reader, 5n + 1000n)).toBe(5n);
    expect(old.calls()).toBeLessThan(80);
    const first = chain(2_000n, 1n);
    expect(await findCreationBlock(first.reader, 1000n)).toBe(1n);
    const recent = chain(11_090_000n, 1n);
    expect(await findCreationBlock(recent.reader, 11_090_000n + 1000n)).toBe(11_090_000n);
    expect(recent.calls()).toBeLessThan(15);
  });

  it("never asks the node for blocks past the latest one", async () => {
    const { reader } = chain(50_000n, 1n, 50_000n);
    expect(await findCreationBlock(reader, 50_000n + 1000n)).toBe(50_000n);
    const older = chain(50_000n, 1n, 49_990n);
    expect(await findCreationBlock(older.reader, 49_990n + 1000n)).toBe(49_990n);
  });

  it("fails, rather than guessing, when the chain cannot answer", async () => {
    const reader: BlockReader = { latestBlock: async () => 10_000n, blockTimestamp: async () => { throw new Error("pruned"); }, requestCreatedBlock: async () => undefined };
    await expect(findCreationBlock(reader, 1n)).rejects.toThrow("pruned");
  });
});

describe("creationBlockOf", () => {
  it("looks a request's creation block up once per contract and id", async () => {
    const map = new Map<string, string>();
    const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
    let looked = 0;
    const find = async () => {
      looked += 1;
      return 11_065_047n;
    };
    expect(await creationBlockOf(store, CURRENT, 1n, find)).toBe(11_065_047n);
    expect(await creationBlockOf(store, CURRENT.toLowerCase(), 1n, find)).toBe(11_065_047n);
    await creationBlockOf(store, CURRENT, 2n, find);
    await creationBlockOf(store, REDEPLOYED, 1n, find);
    expect(looked).toBe(3);
  });
});

describe("paidState", () => {
  const request = { amountUqor: 250_000n };
  const payment = (amountUqor: bigint): Payment => ({ txHash: "T", height: "1", from: "qor1x", amountUqor, timestamp: "" });
  const state = (over: Partial<Parameters<typeof paidState>[0]>): PaidState => paidState({ request, payments: [], failed: false, ...over });

  it("is paid when a payment covers the amount, even if the rest could not be checked", () => {
    expect(state({ payments: [payment(250_000n)], complete: true })).toBe("paid");
    expect(state({ payments: [payment(250_000n)], complete: false })).toBe("paid");
    expect(state({ payments: [payment(250_000n)], failed: true })).toBe("paid");
  });

  it("is unpaid only after a complete search found nothing that covers it", () => {
    expect(state({ complete: true })).toBe("unpaid");
    expect(state({ complete: true, payments: [payment(1n)] })).toBe("unpaid");
  });

  it("is unknown, never unpaid, when the search failed or did not read everything", () => {
    expect(state({ failed: true })).toBe("unknown");
    expect(state({ complete: false })).toBe("unknown");
  });

  it("is checking until the search answers", () => {
    expect(state({})).toBe("checking");
    expect(paidState({ payments: [], failed: false })).toBe("checking");
  });
});
