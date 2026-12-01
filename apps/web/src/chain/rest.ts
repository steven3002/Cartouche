import { QORECHAIN_REST_ENDPOINTS, qorechainTestnet } from "@qorechain/evm";

/**
 * QoreChain testnet's public REST API, called directly from the browser: it has answered with
 * `Access-Control-Allow-Origin: *` since 28 Nov 2026, so no proxy is needed.
 */
export const REST_URL = QORECHAIN_REST_ENDPOINTS[qorechainTestnet.id];
export const COSMOS_CHAIN_ID = "qorechain-diana";
export const EVM_CHAIN_ID = qorechainTestnet.id;

/** The explorer shows mainnet first; the page asks people to switch it to Testnet. */
export function explorerTxUrl(hash: string): string {
  return `https://explore.qore.network/tx/${hash}`;
}

export async function restGet<T>(path: string, fetchImpl: typeof fetch = fetch): Promise<T> {
  const res = await fetchImpl(`${REST_URL}${path}`);
  if (!res.ok) throw new Error(`QoreChain REST answered HTTP ${res.status} for ${path}`);
  return (await res.json()) as T;
}

/** An account's page in the explorer, where every transfer to it can be read. */
export function explorerAddressUrl(qor1Address: string): string {
  return `https://explore.qore.network/address/${qor1Address}`;
}
