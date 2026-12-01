import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { zeroAddress } from "viem";
import { readContract } from "wagmi/actions";

import { payRequestsAbi, payRequestsAddress } from "../../chain/generated/contracts.js";
import { EVM_CHAIN_ID, explorerTxUrl } from "../../chain/rest.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { Notice } from "../../ui/Notice.js";
import { Refusal, REFUSALS, refusalFor } from "../../ui/refusals.js";
import { config } from "../../wagmi.js";
import { ClaimsView, ConflictNotice } from "../check/ClaimsView.js";
import type { HandleConflict } from "../check/handleConflict.js";
import { claimIdsFor } from "../check/registryReads.js";
import { knownAddresses, rememberAddress } from "../lookalike/history.js";
import { LookalikeGate } from "../lookalike/LookalikeGate.js";
import { formatQor } from "../pay-request/requestText.js";
import { fetchPayments, isPaid } from "./paidStatus.js";
import { sendPayment } from "./sendPayment.js";

async function loadRequest(id: bigint) {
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
  const payments = useQuery({
    queryKey: ["payments", idParam, payee],
    queryFn: () => fetchPayments(payee as string, id as bigint),
    enabled: payee !== undefined,
    refetchInterval: 15_000,
  });
  const ids = useQuery({ queryKey: ["ids", payee], queryFn: () => claimIdsFor(payee as string), enabled: payee !== undefined });
  const [again, setAgain] = useState(false);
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
  const paid = payments.data ? isPaid(payments.data, r.amountUqor) : false;
  const known = knownAddresses(localStorage).map((k) => k.address);

  const pay = async () => {
    setError(undefined);
    setBusy(true);
    try {
      const result = await sendPayment(payee, r.amountUqor, r.id);
      rememberAddress(payee, "paid", localStorage);
      setSent(result.txHash);
      await payments.refetch();
    } catch (e) {
      setError(refusalFor(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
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
      {paid && payments.data && (
        <Notice kind="ok">
          Paid.{" "}
          {payments.data.map((p) => (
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
          {paid && (
            <label style={{ display: "block", margin: "0.75rem 0" }}>
              <input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} /> This request is already paid.
              I want to pay it again.
            </label>
          )}
          <button type="button" disabled={busy || (paid && !again) || (conflicts.length > 0 && !conflictChecked)} onClick={pay}>
            {busy ? "Waiting for QoreX…" : `Pay ${formatQor(r.amountUqor)} with QoreX`}
          </button>
          <p style={{ color: "#475467", fontSize: "0.9rem" }}>
            A native QOR transfer, signed by QoreX with both your classical and your post-quantum key, with the memo
            cartouche:pay:{r.id.toString()}.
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
