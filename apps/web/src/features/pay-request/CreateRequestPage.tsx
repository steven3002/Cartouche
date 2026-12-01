import { signText } from "bowline";
import { useState } from "react";
import { Link } from "react-router-dom";
import { parseEventLogs } from "viem";
import { useAccount } from "wagmi";
import { waitForTransactionReceipt, writeContract } from "wagmi/actions";

import { payRequestsAbi, payRequestsAddress } from "../../chain/generated/contracts.js";
import { COSMOS_CHAIN_ID, EVM_CHAIN_ID, explorerTxUrl } from "../../chain/rest.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { Notice } from "../../ui/Notice.js";
import { Refusal, REFUSALS, refusalFor } from "../../ui/refusals.js";
import { config } from "../../wagmi.js";
import { newNonce } from "../claim/claimText.js";
import { requirePqKey } from "../claim/publishClaim.js";
import { RequestQr } from "./RequestQr.js";
import { MAX_NOTE_BYTES, formatQor, noteBytes, parseQor, requestText, type RequestFields } from "./requestText.js";

const LIFETIMES = [
  { label: "1 day", seconds: 86_400n },
  { label: "7 days", seconds: 7n * 86_400n },
  { label: "30 days", seconds: 30n * 86_400n },
];

async function createRequest(fields: RequestFields) {
  await requirePqKey(fields.payee);
  const signed = await signText({ chainId: COSMOS_CHAIN_ID, signer: fields.payee, text: requestText(fields) });
  const hash = await writeContract(config, {
    chainId: EVM_CHAIN_ID,
    address: fields.payrequests,
    abi: payRequestsAbi,
    functionName: "createRequest",
    args: [fields.amountUqor, fields.note, fields.expiry, fields.nonce, signed.pqSignatureHex],
  });
  const receipt = await waitForTransactionReceipt(config, { chainId: EVM_CHAIN_ID, hash });
  if (receipt.status !== "success") throw new Refusal(`The transaction ${hash} failed on chain.`);
  const [event] = parseEventLogs({ abi: payRequestsAbi, eventName: "RequestCreated", logs: receipt.logs });
  if (!event) throw new Refusal(`The transaction ${hash} did not create a request.`);
  return { id: event.args.id, hash };
}

export function CreateRequestPage() {
  const { address } = useAccount();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [lifetime, setLifetime] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<{ id: bigint; hash: string; amountUqor: bigint }>();

  const submit = async () => {
    setError(undefined);
    setBusy(true);
    try {
      if (!address) throw new Refusal("Connect QoreX first.");
      if (!payRequestsAddress) throw new Refusal(REFUSALS.notDeployed);
      if (noteBytes(note) > MAX_NOTE_BYTES) throw new Refusal(REFUSALS.noteTooLong);
      const fields: RequestFields = {
        payrequests: payRequestsAddress,
        payee: address,
        amountUqor: parseQor(amount),
        note,
        nonce: newNonce(),
        expiry: BigInt(Math.floor(Date.now() / 1000)) + LIFETIMES[lifetime].seconds,
      };
      const result = await createRequest(fields);
      setCreated({ ...result, amountUqor: fields.amountUqor });
    } catch (e) {
      setError(refusalFor(e));
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    const link = `${window.location.origin}/pay/${created.id}`;
    return (
      <section className="legacy-page">
        <h1>Pay request {created.id.toString()}</h1>
        <Notice kind="ok">
          Your request for {formatQor(created.amountUqor)} is on chain.{" "}
          <a href={explorerTxUrl(created.hash)} target="_blank" rel="noreferrer">
            View the transaction
          </a>{" "}
          (switch the explorer to Testnet).
        </Notice>
        <p>
          Share this link or QR code. It holds only the request number; the amount, note and your address are read from the
          contract, so nobody can edit them.
        </p>
        <p>
          <Link to={`/pay/${created.id}`}>{link}</Link>
        </p>
        <RequestQr link={link} />
      </section>
    );
  }

  return (
    <section className="legacy-page">
      <h1>Request a payment</h1>
      <p>
        Sign the amount, a note and an expiry with your post-quantum key in QoreX. The PayRequests contract checks the signature
        and stores the request; you get a short link and a QR code to share.
      </p>
      {address && (
        <p>
          Paid to: <AddressFull address={address} />
        </p>
      )}
      <p>
        <label>
          Amount in QOR <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="25" inputMode="decimal" />
        </label>
      </p>
      <p>
        <label>
          Note ({noteBytes(note)}/{MAX_NOTE_BYTES} bytes){" "}
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Logo design, invoice 42" style={{ width: "100%", maxWidth: "32rem", boxSizing: "border-box" }} />
        </label>
      </p>
      <p>
        <label>
          Expires after{" "}
          <select value={lifetime} onChange={(e) => setLifetime(Number(e.target.value))}>
            {LIFETIMES.map((l, i) => (
              <option key={l.label} value={i}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </p>
      <button type="button" disabled={busy || !address || !amount} onClick={submit}>
        {busy ? "Waiting for QoreX…" : "Sign and create the request"}
      </button>
      {error && <Notice kind="error">{error}</Notice>}
    </section>
  );
}
