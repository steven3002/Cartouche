import { useQuery } from "@tanstack/react-query";
import { parseAbiItem, type Address } from "viem";
import { getPublicClient } from "wagmi/actions";

import { EVM_CHAIN_ID } from "../../chain/rest.js";
import { config } from "../../wagmi.js";
import { creationBlockOf, findCreationBlock, type BlockReader } from "./creationBlock.js";
import { acceptedMemos } from "./memos.js";
import { fetchPayments, type Payment } from "./paidStatus.js";
import { paidState, type PaidState } from "./paidState.js";

const REQUEST_CREATED = parseAbiItem(
  "event RequestCreated(uint256 indexed id, address indexed payee, uint256 amountUqor, string note, uint64 expiry)",
);

export interface PaymentStatus {
  state: PaidState;
  payments: Payment[];
  refetch: () => Promise<unknown>;
}

function chainReader(contract: Address, id: bigint): BlockReader {
  const client = getPublicClient(config, { chainId: EVM_CHAIN_ID });
  return {
    latestBlock: () => client.getBlockNumber(),
    blockTimestamp: async (blockNumber) => (await client.getBlock({ blockNumber })).timestamp,
    requestCreatedBlock: async (fromBlock, toBlock) => {
      const logs = await client.getLogs({ address: contract, event: REQUEST_CREATED, args: { id }, fromBlock, toBlock });
      return logs[0]?.blockNumber ?? undefined;
    },
  };
}

export interface RequestRef {
  id: bigint;
  payee: Address;
  amountUqor: bigint;
  createdAt: bigint;
}

/**
 * Whether a request has been paid: transfers to the payee carrying one of the request's memos, from
 * the block the request was created in on. "unknown" means the check failed or could not read every
 * transfer, and the payer must not be told the request is unpaid.
 */
export function usePaymentStatus(contract: Address, request: RequestRef | undefined): PaymentStatus {
  const id = request?.id;
  const creation = useQuery({
    queryKey: ["creation-block", contract, String(id)],
    queryFn: () =>
      creationBlockOf(localStorage, contract, id as bigint, () => findCreationBlock(chainReader(contract, id as bigint), (request as RequestRef).createdAt)),
    enabled: request !== undefined,
  });
  const search = useQuery({
    queryKey: ["payments", contract, String(id), creation.data?.toString()],
    queryFn: () => fetchPayments((request as RequestRef).payee, acceptedMemos(contract, id as bigint), creation.data as bigint),
    enabled: request !== undefined && creation.data !== undefined,
    refetchInterval: 15_000,
  });

  const payments = search.data?.payments ?? [];
  return {
    state: paidState({ request, payments, complete: search.data?.complete, failed: Boolean(creation.error || search.error) }),
    payments,
    refetch: () => search.refetch(),
  };
}
