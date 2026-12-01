import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { nativeAddress } from "bowline";
import { zeroAddress, type Address } from "viem";
import { readContract } from "wagmi/actions";

import { payRequestsAbi, payRequestsAddress } from "../../chain/generated/contracts.js";
import { EVM_CHAIN_ID, explorerAddressUrl, explorerTxUrl } from "../../chain/rest.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { Notice } from "../../ui/Notice.js";
import { Refusal, REFUSALS, refusalFor } from "../../ui/refusals.js";
import { config } from "../../wagmi.js";
import { ClaimsView, ConflictNotice } from "../check/ClaimsView.js";
import type { HandleConflict } from "../check/handleConflict.js";
import { claimIdsFor } from "../check/registryReads.js";
import { knownAddresses, rememberAddress } from "../lookalike/history.js";
import { LookalikeGate } from "../lookalike/LookalikeGate.js";
import { formatQor, paymentMemo } from "../pay-request/requestText.js";
import { usePaymentStatus } from "./usePaymentStatus.js";
import { sendPayment } from "./sendPayment.js";

/** Reads a pay request's terms from the contract; an unknown id is refused in plain English. */
export async function loadRequest(id: bigint) {
  if (!payRequestsAddress) throw new Refusal(REFUSALS.notDeployed);
  const request = await readContract(config, {
    chainId: EVM_CHAIN_ID,
    address: payRequestsAddress,
    abi: payRequestsAbi,
    functionName: "requestOf",
    args: [id],
  });
  if (request.payee === zeroAddress) throw new Refusal(REFUSALS.requestMissing);
  return request;
}

export function PayPage() {
  const { id: idParam = "" } = useParams();
  const id = /^[1-9]\d{0,30}$/.test(idParam) ? BigInt(idParam) : undefined;
  const request = useQuery({ queryKey: ["request", idParam], queryFn: () => loadRequest(id as bigint), enabled: id !== undefined });
  const payee = request.data?.payee;
  const payStatus = usePaymentStatus(
    payRequestsAddress as Address,
    request.data && payRequestsAddress ? { id: request.data.id, payee: request.data.payee, amountUqor: request.data.amountUqor, createdAt: request.data.createdAt } : undefined,
  );
  const ids = useQuery({ queryKey: ["ids", payee], queryFn: () => claimIdsFor(payee as string), enabled: payee !== undefined });
  const [again, setAgain] = useState(false);
  const [unknownChecked, setUnknownChecked] = useState(false);
  const [conflicts, setConflicts] = useState<HandleConflict[]>([]);
  const [conflictChecked, setConflictChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<string>();

  if (id === undefined) return <Notice kind="error">{REFUSALS.requestMissing}</Notice>;
  if (request.error) return <Notice kind="error">{refusalFor(request.error)}</Notice>;
  if (!request.data || !payee) return <p>Reading pay request {idParam} from the chain…</p>;

  const r = request.data;
  const expired = r.expiry <= BigInt(Math.floor(Date.now() / 1000));
  const paid = payStatus.state === "paid";
  const unknown = payStatus.state === "unknown";
  const checking = payStatus.state === "checking";
  const known = knownAddresses(localStorage).map((k) => k.address);

  const pay = async () => {
    setError(undefined);
    setBusy(true);
    try {
      const result = await sendPayment(payee, r.amountUqor, r.id, payRequestsAddress as Address);
      rememberAddress(payee, "paid", localStorage);
      setSent(result.txHash);
      await payStatus.refetch();
    } catch (e) {
      setError(refusalFor(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="legacy-page">
      <h1>Pay request {r.id.toString()}</h1>
      <p style={{ fontSize: "1.6rem", margin: "0.5rem 0" }}>{formatQor(r.amountUqor)}</p>
      {r.note && <p>“{r.note}”</p>}
      <p>
        To: <AddressFull address={payee} />
      </p>
      <p style={{ color: "#475467", fontSize: "0.9rem" }}>
        The payee signed these terms with ML-DSA-87 and the PayRequests contract checked the signature before storing them.
        Expires {new Date(Number(r.expiry) * 1000).toUTCString()}.
      </p>

      <h2>Who is the payee?</h2>
      {ids.data ? <ClaimsView ids={ids.data} onConflicts={setConflicts} /> : <p>Reading the payee's identity claims…</p>}

      <h2>Pay</h2>
      {paid && (
        <Notice kind="ok">
          Paid.{" "}
          {payStatus.payments.map((p) => (
            <a key={p.txHash} href={explorerTxUrl(p.txHash)} target="_blank" rel="noreferrer" style={{ marginRight: "0.5rem" }}>
              {formatQor(p.amountUqor)} at height {p.height}
            </a>
          ))}
        </Notice>
      )}
      {expired ? (
        <Notice kind="error">{REFUSALS.requestExpired}</Notice>
      ) : (
        <LookalikeGate address={payee} known={known}>
          {conflicts.map((c) => (
            <ConflictNotice key={`${c.platform}:${c.handle}`} conflict={c} />
          ))}
          {conflicts.length > 0 && (
            <label style={{ display: "block", margin: "0.75rem 0" }}>
              <input type="checkbox" checked={conflictChecked} onChange={(e) => setConflictChecked(e.target.checked)} /> I have confirmed
              with the person that this is their address.
            </label>
          )}
          {unknown && (
            <>
              <Notice kind="warn">
                {REFUSALS.paymentUnknown}{" "}
                <a href={explorerAddressUrl(nativeAddress(payee))} target="_blank" rel="noreferrer">
                  Open the payee in the explorer
                </a>{" "}
                (switch it to Testnet).
              </Notice>
              <label style={{ display: "block", margin: "0.75rem 0" }}>
                <input type="checkbox" checked={unknownChecked} onChange={(e) => setUnknownChecked(e.target.checked)} /> I have looked, and this
                request is not paid yet.
              </label>
            </>
          )}
          {paid && (
            <label style={{ display: "block", margin: "0.75rem 0" }}>
              <input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} /> This request is already paid.
              I want to pay it again.
            </label>
          )}
          <button
            type="button"
            disabled={busy || checking || (paid && !again) || (unknown && !unknownChecked) || (conflicts.length > 0 && !conflictChecked)}
            onClick={pay}
          >
            {busy ? "Waiting for QoreX…" : checking ? "Checking whether it is already paid…" : `Pay ${formatQor(r.amountUqor)} with QoreX`}
          </button>
          <p style={{ color: "#475467", fontSize: "0.9rem", overflowWrap: "anywhere" }}>
            A native QOR transfer, signed by QoreX with both your classical and your post-quantum key, with the memo{" "}
            {paymentMemo(payRequestsAddress as Address, r.id)}.
          </p>
        </LookalikeGate>
      )}
      {sent && (
        <Notice kind="ok">
          Sent.{" "}
          <a href={explorerTxUrl(sent)} target="_blank" rel="noreferrer">
            View the transaction
          </a>{" "}
          (switch the explorer to Testnet).
        </Notice>
      )}
      {error && <Notice kind="error">{error}</Notice>}
    </section>
  );
}
