import { readFileSync } from "node:fs";

import { evmAddress } from "bowline";
import { describe, expect, it } from "vitest";

import { fetchPayments, isPaid, paymentsFor, type TxSearchAnswer } from "../src/features/payment/paidStatus.js";

const saved = JSON.parse(readFileSync(new URL("./fixtures/transfers-answer.json", import.meta.url), "utf8")) as TxSearchAnswer;
const PAYEE = "qor15zllqqv34lp8wp7z6waen2rr77zgme2qhgy57x";

function withMemo(memo: string, code = 0): TxSearchAnswer {
  return {
    txs: saved.txs?.map((t) => ({ ...t, body: { ...t.body, memo } })),
    tx_responses: saved.tx_responses?.map((r) => ({ ...r, code })),
  };
}

describe("paid status", () => {
  it("ignores the saved transfer, whose memo names no request", () => {
    expect(saved.txs?.[0].body?.memo).toBe("mzk:starter-grant");
    expect(paymentsFor(saved, PAYEE, 7n)).toEqual([]);
  });

  it("finds a successful transfer whose memo names the request", () => {
    const payments = paymentsFor(withMemo("cartouche:pay:7"), PAYEE, 7n);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ amountUqor: 200_000n, txHash: saved.tx_responses?.[0].txhash });
    expect(isPaid(payments, 200_000n)).toBe(true);
    expect(isPaid(payments, 200_001n)).toBe(false);
  });

  it("does not count another request, a failed transaction or another payee", () => {
    expect(paymentsFor(withMemo("cartouche:pay:70"), PAYEE, 7n)).toEqual([]);
    expect(paymentsFor(withMemo("cartouche:pay:7", 5), PAYEE, 7n)).toEqual([]);
    expect(paymentsFor(withMemo("cartouche:pay:7"), "qor1zvf7n6qjyx8855nh09g5u9qncxuf5un3w9tn7l", 7n)).toEqual([]);
  });

  it("asks QoreChain REST for transfers to the payee's qor1 address, newest first", async () => {
    let asked = "";
    const fetchImpl = (async (url: string) => {
      asked = url;
      return new Response(JSON.stringify(withMemo("cartouche:pay:7")));
    }) as typeof fetch;
    expect(await fetchPayments(evmAddress(PAYEE), 7n, fetchImpl)).toHaveLength(1);
    expect(decodeURIComponent(asked)).toContain(`transfer.recipient='${PAYEE}'`);
    expect(asked).toContain("order_by=ORDER_BY_DESC");
  });
});
