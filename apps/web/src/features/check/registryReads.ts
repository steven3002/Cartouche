import { evmAddress, keyStatus } from "bowline";
import type { Address, Hex } from "viem";
import { getPublicClient, readContract } from "wagmi/actions";

import { cartoucheRegistryAbi, cartoucheRegistryAddress } from "../../chain/generated/contracts.js";
import { EVM_CHAIN_ID } from "../../chain/rest.js";
import { Refusal, REFUSALS } from "../../ui/refusals.js";
import { config } from "../../wagmi.js";
import { normalizeHandle } from "../claim/claimText.js";
import { keyHashOf, type OnChainClaim } from "./claimState.js";

export async function readRegistry<T>(functionName: string, args: readonly unknown[]): Promise<T> {
  if (!cartoucheRegistryAddress) throw new Refusal(REFUSALS.notDeployed);
  const params = { chainId: EVM_CHAIN_ID, address: cartoucheRegistryAddress, abi: cartoucheRegistryAbi, functionName, args };
  return (await readContract(config, params as never)) as T;
}

/** Claim ids for an address (`0x…` or `qor1…`), a handle, `@handle` or a profile link. */
export async function claimIdsFor(query: string): Promise<bigint[]> {
  const q = query.trim();
  if (/^(0x[0-9a-fA-F]{40}|qor1[0-9a-z]{38,})$/.test(q)) return readRegistry<bigint[]>("claimIdsOf", [evmAddress(q)]);
  const handle = normalizeHandle(q.replace(/\/+$/, "").split("/").pop() ?? "");
  const ids = await Promise.all([0, 1].map((p) => readRegistry<bigint[]>("claimIdsOfHandle", [p, handle])));
  return ids.flat();
}

export async function loadClaims(ids: readonly bigint[]): Promise<OnChainClaim[]> {
  return Promise.all(ids.map((id) => readRegistry<OnChainClaim>("getClaim", [id])));
}

/** Every claim that names this handle, by any account. */
export async function claimsForHandle(platform: number, handle: string): Promise<OnChainClaim[]> {
  return loadClaims(await readRegistry<bigint[]>("claimIdsOfHandle", [platform, handle]));
}

/** The hash of the owner's registered key now, or null when they have none. */
export async function currentKeyHash(owner: Address): Promise<Hex | null> {
  const status = await keyStatus(getPublicClient(config, { chainId: EVM_CHAIN_ID }), owner);
  return status.registered ? keyHashOf(status.pubkey) : null;
}
