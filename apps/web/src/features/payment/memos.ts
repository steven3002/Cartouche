import type { Address } from "viem";

import { paymentMemo } from "../pay-request/requestText.js";

/**
 * The first payments used the memo `cartouche:pay:<id>`, which names no contract. It stays valid only
 * for the requests that existed when the memo changed: the first `maxRequestId` requests of the
 * deployment at `contract`. A request created later, or on any other contract, never accepts it.
 */
export const LEGACY_MEMO = {
  contract: "0xfb08182bAc1288773Fb7deAd62Df0Ce389244aa4",
  maxRequestId: 2n,
} as const;

export function legacyPaymentMemo(id: bigint): string {
  return `cartouche:pay:${id}`;
}

/** Every memo that counts as a payment for this request, the contract's own memo first. */
export function acceptedMemos(contract: Address, id: bigint): string[] {
  const memos = [paymentMemo(contract, id)];
  if (contract.toLowerCase() === LEGACY_MEMO.contract.toLowerCase() && id >= 1n && id <= LEGACY_MEMO.maxRequestId) {
    memos.push(legacyPaymentMemo(id));
  }
  return memos;
}
