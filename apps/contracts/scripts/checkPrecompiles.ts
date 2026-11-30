import { qorechainTestnet } from "@qorechain/evm";
import { keyStatus, IQORE_PQC_ABI, PQC_VERIFY_ADDRESS } from "bowline";
import { createPublicClient, http, isAddress, type Address } from "viem";

// Calls both PQC precompiles on testnet with plain eth_call (never with a state override, which
// makes them return empty data) and prints what they answer for the given accounts.
const accounts = process.argv.slice(2);
if (accounts.length === 0 || !accounts.every((a) => isAddress(a))) {
  console.error("Usage: pnpm check:precompiles <0x address> [<0x address> ...]");
  process.exit(1);
}

const client = createPublicClient({ chain: qorechainTestnet, transport: http() });
console.log(`chain id ${await client.getChainId()}, block ${await client.getBlockNumber()}`);

for (const account of accounts as Address[]) {
  const status = await keyStatus(client, account);
  console.log(
    `pqcKeyStatus(${account}): registered=${status.registered} algorithmId=${status.algorithmId} ` +
      `pubkeyBytes=${(status.pubkey.length - 2) / 2} possessionProven=${status.possessionProven}`,
  );
}

const valid = await client.readContract({
  address: PQC_VERIFY_ADDRESS,
  abi: IQORE_PQC_ABI,
  functionName: "pqcVerify",
  args: [`0x${"00".repeat(2592)}`, `0x${"00".repeat(4627)}`, "0x00"],
});
console.log(`pqcVerify(zero key, zero signature, 0x00) answered ${valid} (an inactive precompile answers with no data)`);
