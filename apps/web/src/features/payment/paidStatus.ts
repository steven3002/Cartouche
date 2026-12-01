import { nativeAddress } from "bowline";

import { restGet } from "../../chain/rest.js";

/** The fields of `GET /cosmos/tx/v1beta1/txs` that paid status reads. */
export interface TxSearchAnswer {
  txs?: {
    body?: {
      memo?: string;
      messages?: { "@type"?: string; from_address?: string; to_address?: string; amount?: { denom?: string; amount?: string }[] }[];
    };
  }[];
  tx_responses?: { txhash?: string; height?: string; code?: number; timestamp?: string }[];
  total?: string;
}

export interface Payment {
  txHash: string;
  height: string;
  from: string;
  amountUqor: bigint;
  timestamp: string;
}

/** What the search found, and whether it looked at every transfer there is. */
export interface PaymentSearch {
  payments: Payment[];
  complete: boolean;
}

const MSG_SEND = "/cosmos.bank.v1beta1.MsgSend";
export const PAGE_SIZE = 100;
/** At most 2,000 transfers since the request are read; a payee busier than that is reported as unchecked. */
export const MAX_PAGES = 20;

/**
 * Successful transfers to `payee` whose memo is one of `memos` and that were included at or after
 * `minHeight`, adding up the uqor of every `MsgSend` to the payee in each transaction.
 */
export function paymentsFor(answer: TxSearchAnswer, payee: string, memos: readonly string[], minHeight: bigint): Payment[] {
  const to = nativeAddress(payee);
  const payments: Payment[] = [];
  (answer.txs ?? []).forEach((tx, i) => {
    const res = answer.tx_responses?.[i];
    if (!res || res.code !== 0 || !memos.includes(tx.body?.memo ?? "\u0000")) return;
    if (!/^\d+$/.test(res.height ?? "") || BigInt(res.height as string) < minHeight) return;
    const sends = (tx.body?.messages ?? []).filter((m) => m["@type"] === MSG_SEND && m.to_address === to);
    const amountUqor = sends
      .flatMap((m) => m.amount ?? [])
      .filter((c) => c.denom === "uqor" && /^\d+$/.test(c.amount ?? ""))
      .reduce((sum, c) => sum + BigInt(c.amount as string), 0n);
    if (amountUqor > 0n) {
      payments.push({ txHash: res.txhash ?? "", height: res.height as string, from: sends[0]?.from_address ?? "", amountUqor, timestamp: res.timestamp ?? "" });
    }
  });
  return payments;
}

/** True when one payment alone covers the requested amount. */
export function isPaid(payments: readonly Payment[], amountUqor: bigint): boolean {
  return payments.some((p) => p.amountUqor >= amountUqor);
}

/**
 * Reads every transfer to the payee from the request's creation block on, one page at a time, and keeps
 * those that carry one of the request's memos. The REST query itself is limited to that height, so a
 * busy payee's older transfers never push the real payment out of view.
 */
export async function fetchPayments(
  payee: string,
  memos: readonly string[],
  createdBlock: bigint,
  fetchImpl: typeof fetch = fetch,
  pageSize = PAGE_SIZE,
): Promise<PaymentSearch> {
  const found = new Map<string, Payment>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const params = new URLSearchParams({
      query: `transfer.recipient='${nativeAddress(payee)}' AND tx.height>=${createdBlock}`,
      limit: String(pageSize),
      page: String(page),
      order_by: "ORDER_BY_DESC",
    });
    const answer = await restGet<TxSearchAnswer>(`/cosmos/tx/v1beta1/txs?${params}`, fetchImpl);
    paymentsFor(answer, payee, memos, createdBlock).forEach((p) => found.set(p.txHash, p));
    const returned = answer.txs?.length ?? 0;
    const total = /^\d+$/.test(answer.total ?? "") ? Number(answer.total) : undefined;
    const done = total !== undefined ? page * pageSize >= total : returned < pageSize;
    if (done) return { payments: [...found.values()], complete: true };
    // The node says there is more but sent nothing: do not take that for the end.
    if (returned === 0) break;
  }
  return { payments: [...found.values()], complete: false };
}
