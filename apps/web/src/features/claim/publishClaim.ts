import { keyStatus, signText } from "bowline";
import { parseEventLogs, type Address, type Hex } from "viem";
import { getPublicClient, waitForTransactionReceipt, writeContract } from "wagmi/actions";

import { cartoucheRegistryAbi, cartoucheRegistryAddress } from "../../chain/generated/contracts.js";
import { COSMOS_CHAIN_ID, EVM_CHAIN_ID } from "../../chain/rest.js";
import { Refusal, REFUSALS } from "../../ui/refusals.js";
import { config } from "../../wagmi.js";
import { claimText, type ClaimFields } from "./claimText.js";

export function registryAddress(): Address {
  if (!cartoucheRegistryAddress) throw new Refusal(REFUSALS.notDeployed);
  return cartoucheRegistryAddress;
}

/** Refuses before any signing step when the account has no usable post-quantum key on chain. */
export async function requirePqKey(account: Address): Promise<void> {
  const client = getPublicClient(config, { chainId: EVM_CHAIN_ID });
  const status = await keyStatus(client, account);
  if (!status.registered) throw new Refusal(REFUSALS.noPqKey);
  if (!status.possessionProven) throw new Refusal(REFUSALS.possession);
}

/** Asks QoreX to sign the claim text with ML-DSA-87 and returns the 4,627-byte signature. */
export async function signClaim(fields: ClaimFields): Promise<Hex> {
  const signed = await signText({ chainId: COSMOS_CHAIN_ID, signer: fields.owner, text: claimText(fields) });
  return signed.pqSignatureHex;
}

/** Sends `publishClaim` and returns the new claim's id once the transaction is in a block. */
export async function sendClaim(fields: ClaimFields, signature: Hex): Promise<{ id: bigint; hash: Hex }> {
  const hash = await writeContract(config, {
    chainId: EVM_CHAIN_ID,
    address: fields.registry,
    abi: cartoucheRegistryAbi,
    functionName: "publishClaim",
    args: [fields.platform, fields.handle, fields.nonce, fields.expiry, signature],
  });
  const receipt = await waitForTransactionReceipt(config, { chainId: EVM_CHAIN_ID, hash });
  if (receipt.status !== "success") throw new Refusal(`The transaction ${hash} failed on chain.`);
  const [event] = parseEventLogs({ abi: cartoucheRegistryAbi, eventName: "ClaimPublished", logs: receipt.logs });
  if (!event) throw new Refusal(`The transaction ${hash} did not publish a claim.`);
  return { id: event.args.id, hash };
}

/** Sends `revokeClaim` for one of the connected account's claims. */
export async function revokeClaim(id: bigint): Promise<Hex> {
  const hash = await writeContract(config, {
    chainId: EVM_CHAIN_ID,
    address: registryAddress(),
    abi: cartoucheRegistryAbi,
    functionName: "revokeClaim",
    args: [id],
  });
  const receipt = await waitForTransactionReceipt(config, { chainId: EVM_CHAIN_ID, hash });
  if (receipt.status !== "success") throw new Refusal(`The transaction ${hash} failed on chain.`);
  return hash;
}
