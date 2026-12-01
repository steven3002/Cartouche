import { readFileSync } from "node:fs";

import { evmAddress, nativeAddress } from "bowline";
import { describe, expect, it } from "vitest";

import { MAX_PAGES, fetchPayments, isPaid, paymentsFor, type TxSearchAnswer } from "../src/features/payment/paidStatus.js";

const saved = JSON.parse(readFileSync(new URL("./fixtures/transfers-answer.json", import.meta.url), "utf8")) as TxSearchAnswer;
const PAYEE = "qor15zllqqv34lp8wp7z6waen2rr77zgme2qhgy57x";
const MEMO = "cartouche:pay:0xfb08182bac1288773fb7dead62df0ce389244aa4:7";
const SAVED_HEIGHT = 10_992_212n;

function withMemo(memo: string, code = 0): TxSearchAnswer {
  return {
    ...saved,
    txs: saved.txs?.map((t) => ({ ...t, body: { ...t.body, memo } })),
    tx_responses: saved.tx_responses?.map((r) => ({ ...r, code })),
  };
}

describe("paymentsFor", () => {
  it("ignores the saved transfer, whose memo names no request", () => {
    expect(saved.txs?.[0].body?.memo).toBe("mzk:starter-grant");
    expect(paymentsFor(saved, PAYEE, [MEMO], 0n)).toEqual([]);
  });

  it("finds a successful transfer whose memo is one of the request's memos", () => {
    const payments = paymentsFor(withMemo(MEMO), PAYEE, [MEMO], SAVED_HEIGHT);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ amountUqor: 200_000n, txHash: saved.tx_responses?.[0].txhash, height: "10992212" });
    expect(isPaid(payments, 200_000n)).toBe(true);
    expect(isPaid(payments, 200_001n)).toBe(false);
  });

  it("counts a payment in the creation block and refuses one in an earlier block", () => {
    expect(paymentsFor(withMemo(MEMO), PAYEE, [MEMO], SAVED_HEIGHT)).toHaveLength(1);
    expect(paymentsFor(withMemo(MEMO), PAYEE, [MEMO], SAVED_HEIGHT + 1n)).toEqual([]);
  });

  it("does not count another request, another contract, a failed transaction or another payee", () => {
    expect(paymentsFor(withMemo("cartouche:pay:0xfb08182bac1288773fb7dead62df0ce389244aa4:70"), PAYEE, [MEMO], 0n)).toEqual([]);
    expect(paymentsFor(withMemo("cartouche:pay:0x0000000000000000000000000000000000000001:7"), PAYEE, [MEMO], 0n)).toEqual([]);
    expect(paymentsFor(withMemo("cartouche:pay:7"), PAYEE, [MEMO], 0n)).toEqual([]);
    expect(paymentsFor(withMemo(MEMO, 5), PAYEE, [MEMO], 0n)).toEqual([]);
    expect(paymentsFor(withMemo(MEMO), "qor1zvf7n6qjyx8855nh09g5u9qncxuf5un3w9tn7l", [MEMO], 0n)).toEqual([]);
  });

  it("counts the older memo only when it is among the accepted ones", () => {
    expect(paymentsFor(withMemo("cartouche:pay:7"), PAYEE, [MEMO, "cartouche:pay:7"], 0n)).toHaveLength(1);
  });
});

/** A fake REST endpoint holding a payee's transfers, newest first, that answers like the real one. */
function fakeRest(items: { height: number; memo: string; hash: string }[], total?: number | string) {
  const asked: URLSearchParams[] = [];
  const fetchImpl = (async (url: string) => {
    const params = new URL(url).searchParams;
    asked.push(params);
    const size = Number(params.get("limit"));
    const page = Number(params.get("page"));
    const slice = items.slice((page - 1) * size, page * size);
    const body: TxSearchAnswer = {
      total: String(total ?? items.length),
      txs: slice.map((i) => ({
        body: { memo: i.memo, messages: [{ "@type": "/cosmos.bank.v1beta1.MsgSend", from_address: "qor1payer", to_address: PAYEE, amount: [{ denom: "uqor", amount: "250000" }] }] },
      })),
      tx_responses: slice.map((i) => ({ txhash: i.hash, height: String(i.height), code: 0, timestamp: "2026-12-01T00:00:00Z" })),
    };
    return new Response(JSON.stringify(body));
  }) as unknown as typeof fetch;
  return { asked, fetchImpl };
}

function transfers(count: number, matchAt: number[]) {
  return Array.from({ length: count }, (_, i) => ({
    height: 20_000 - i,
    memo: matchAt.includes(i) ? MEMO : "",
    hash: `HASH${i}`,
  }));
}

describe("fetchPayments", () => {
  it("limits the query to the creation block and asks for the payee's qor1 address", async () => {
    const { asked, fetchImpl } = fakeRest(transfers(3, [1]));
    const out = await fetchPayments(evmAddress(PAYEE), [MEMO], 19_990n, fetchImpl);
    expect(out.complete).toBe(true);
    expect(out.payments.map((p) => p.txHash)).toEqual(["HASH1"]);
    expect(asked[0].get("query")).toBe(`transfer.recipient='${PAYEE}' AND tx.height>=19990`);
    expect(asked[0].get("order_by")).toBe("ORDER_BY_DESC");
    expect(nativeAddress(evmAddress(PAYEE))).toBe(PAYEE);
  });

  it("finds a payment buried 230 transfers deep by reading page after page", async () => {
    const { asked, fetchImpl } = fakeRest(transfers(250, [230]));
    const out = await fetchPayments(PAYEE, [MEMO], 1n, fetchImpl);
    expect(out).toMatchObject({ complete: true });
    expect(out.payments.map((p) => p.txHash)).toEqual(["HASH230"]);
    expect(asked.map((p) => p.get("page"))).toEqual(["1", "2", "3"]);
  });

  it("stops at the last page and does not ask for another", async () => {
    const { asked, fetchImpl } = fakeRest(transfers(200, []));
    await fetchPayments(PAYEE, [MEMO], 1n, fetchImpl);
    expect(asked).toHaveLength(2);
    const empty = fakeRest([]);
    expect(await fetchPayments(PAYEE, [MEMO], 1n, empty.fetchImpl)).toEqual({ payments: [], complete: true });
    expect(empty.asked).toHaveLength(1);
  });

  it("reports an incomplete search instead of a short answer when the payee is too busy", async () => {
    const { asked, fetchImpl } = fakeRest(transfers(2_100, [0]), 1_000_000);
    const out = await fetchPayments(PAYEE, [MEMO], 1n, fetchImpl);
    expect(out.complete).toBe(false);
    expect(asked).toHaveLength(MAX_PAGES);
    expect(out.payments.map((p) => p.txHash)).toEqual(["HASH0"]);
  });

  it("does not take an empty page for the end when the node says there is more", async () => {
    const { fetchImpl } = fakeRest(transfers(100, [5]), 500);
    const out = await fetchPayments(PAYEE, [MEMO], 1n, fetchImpl);
    expect(out.complete).toBe(false);
    expect(out.payments).toHaveLength(1);
  });

  it("works without a total, from the size of the page", async () => {
    const items = transfers(150, [120]);
    const fetchImpl = (async (url: string) => {
      const params = new URL(url).searchParams;
      const page = Number(params.get("page"));
      const inner = await (fakeRest(items).fetchImpl(url) as Promise<Response>).then((r) => r.json());
      delete inner.total;
      return new Response(JSON.stringify({ ...inner, page }));
    }) as unknown as typeof fetch;
    const out = await fetchPayments(PAYEE, [MEMO], 1n, fetchImpl);
    expect(out).toMatchObject({ complete: true });
    expect(out.payments).toHaveLength(1);
  });

  it("counts a transfer once when a new one pushes it onto the next page", async () => {
    const items = transfers(120, [99]);
    let call = 0;
    const fetchImpl = (async (url: string) => {
      call += 1;
      const params = new URL(url).searchParams;
      const shifted = call === 1 ? items : [{ height: 20_001, memo: "", hash: "NEW" }, ...items];
      return fakeRest(shifted).fetchImpl(url.replace(/page=\d+/, `page=${params.get("page")}`));
    }) as unknown as typeof fetch;
    const out = await fetchPayments(PAYEE, [MEMO], 1n, fetchImpl);
    expect(out.payments).toHaveLength(1);
  });

  it("fails, so the status is unknown, when a page cannot be read", async () => {
    let calls = 0;
    const fetchImpl = (async (url: string) => {
      calls += 1;
      return calls === 1 ? fakeRest(transfers(250, [])).fetchImpl(url) : new Response("", { status: 503 });
    }) as unknown as typeof fetch;
    await expect(fetchPayments(PAYEE, [MEMO], 1n, fetchImpl)).rejects.toThrow("HTTP 503");
  });
});
