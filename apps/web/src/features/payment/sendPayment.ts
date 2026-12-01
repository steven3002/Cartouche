import { nativeAddress, send, sendNative, type QorexNativeProvider } from "bowline";
import type { Address } from "viem";

import { COSMOS_CHAIN_ID } from "../../chain/rest.js";
import { Refusal, REFUSALS } from "../../ui/refusals.js";
import { paymentMemo } from "../pay-request/requestText.js";

function native(): QorexNativeProvider {
  const provider = (globalThis as { qorex?: { native?: QorexNativeProvider } }).qorex?.native;
  if (!provider) throw new Refusal(REFUSALS.qorexMissing);
  return provider;
}

/** The payer's qor1 address on QoreX's native lane (asks to connect once per site). */
export async function payerAddress(): Promise<string> {
  const provider = native();
  await provider.enable(COSMOS_CHAIN_ID);
  return (await provider.getKey(COSMOS_CHAIN_ID)).bech32Address;
}

/**
 * Pays a request with a native QOR transfer that QoreX signs with both its classical and its
 * ML-DSA-87 key; the memo `cartouche:pay:<contract>:<id>` ties it to this request of this contract.
 */
export async function sendPayment(payee: string, amountUqor: bigint, id: bigint, contract: Address) {
  const from = await payerAddress();
  return sendNative({
    chainId: COSMOS_CHAIN_ID,
    messages: [send(from, nativeAddress(payee), amountUqor)],
    memo: paymentMemo(contract, id),
    native: native(),
  });
}
