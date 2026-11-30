import { nativeAddress } from "bowline";

import { restGet } from "../../chain/rest.js";
import { paymentMemo } from "../pay-request/requestText.js";

/** The fields of `GET /cosmos/tx/v1beta1/txs` that paid status reads. */
export interface TxSearchAnswer {
  txs?: {
    body?: {
      memo?: string;
      messages?: { "@type"?: string; from_address?: string; to_address?: string; amount?: { denom?: string; amount?: string }[] }[];
    };
  }[];
  tx_responses?: { txhash?: string; height?: string; code?: number; timestamp?: string }[];
}

export interface Payment {
  txHash: string;
  height: string;
  from: string;
  amountUqor: bigint;
  timestamp: string;
}

const MSG_SEND = "/cosmos.bank.v1beta1.MsgSend";

/**
 * Successful transfers to `payee` whose memo names request `id`, adding up the uqor of every
 * `MsgSend` to the payee in each transaction.
 */
export function paymentsFor(answer: TxSearchAnswer, payee: string, id: bigint): Payment[] {
  const to = nativeAddress(payee);
  const memo = paymentMemo(id);
  const payments: Payment[] = [];
  (answer.txs ?? []).forEach((tx, i) => {
    const res = answer.tx_responses?.[i];
    if (!res || res.code !== 0 || tx.body?.memo !== memo) return;
    const sends = (tx.body.messages ?? []).filter((m) => m["@type"] === MSG_SEND && m.to_address === to);
    const amountUqor = sends
      .flatMap((m) => m.amount ?? [])
      .filter((c) => c.denom === "uqor" && /^\d+$/.test(c.amount ?? ""))
      .reduce((sum, c) => sum + BigInt(c.amount as string), 0n);
    if (amountUqor > 0n) {
      payments.push({ txHash: res.txhash ?? "", height: res.height ?? "", from: sends[0]?.from_address ?? "", amountUqor, timestamp: res.timestamp ?? "" });
    }
  });
  return payments;
}

/** True when one payment alone covers the requested amount. */
export function isPaid(payments: readonly Payment[], amountUqor: bigint): boolean {
  return payments.some((p) => p.amountUqor >= amountUqor);
}

/** Reads the latest 100 transfers to the payee from QoreChain REST and keeps those for this request. */
export async function fetchPayments(payee: string, id: bigint, fetchImpl: typeof fetch = fetch): Promise<Payment[]> {
  const params = new URLSearchParams({
    query: `transfer.recipient='${nativeAddress(payee)}'`,
    limit: "100",
    order_by: "ORDER_BY_DESC",
  });
  return paymentsFor(await restGet<TxSearchAnswer>(`/cosmos/tx/v1beta1/txs?${params}`, fetchImpl), payee, id);
}
