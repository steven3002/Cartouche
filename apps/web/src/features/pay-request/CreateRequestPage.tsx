import { useQuery } from "@tanstack/react-query";
import { signText } from "bowline";
import { ArrowRight, Share2 } from "lucide-react";
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { parseEventLogs } from "viem";
import { useAccount } from "wagmi";
import { waitForTransactionReceipt, writeContract } from "wagmi/actions";

import { payRequestsAbi, payRequestsAddress } from "../../chain/generated/contracts.js";
import { COSMOS_CHAIN_ID, EVM_CHAIN_ID, explorerTxUrl } from "../../chain/rest.js";
import { WalletButton } from "../../app/WalletButton.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { CopyButton } from "../../ui/CopyButton.js";
import { Notice } from "../../ui/Notice.js";
import { actionErrorText } from "../../ui/loadError.js";
import { Refusal, REFUSALS } from "../../ui/refusals.js";
import { ui } from "../../ui/styles.js";
import { formatDateTime, Ticket } from "../../ui/Ticket.js";
import { config } from "../../wagmi.js";
import { claimIdsFor } from "../check/registryReads.js";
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

/** The amount as it will read on the ticket, or a dash while the field is empty or not a number yet. */
function previewAmount(input: string): string {
  try {
    return input.trim() ? formatQor(parseQor(input)) : "— QOR";
  } catch {
    return "— QOR";
  }
}

export function CreateRequestPage() {
  const { address } = useAccount();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [lifetime, setLifetime] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<{ id: bigint; hash: string; amountUqor: bigint; note: string; expiry: bigint }>();
  const amountId = useId();
  const noteId = useId();
  const claims = useQuery({ queryKey: ["ids", address], queryFn: () => claimIdsFor(address as string), enabled: Boolean(address && payRequestsAddress) });
  const bytes = noteBytes(note);
  const previewExpiry = BigInt(Math.floor(Date.now() / 1000)) + LIFETIMES[lifetime].seconds;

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
      setCreated({ ...result, amountUqor: fields.amountUqor, note: fields.note, expiry: fields.expiry });
    } catch (e) {
      setError(actionErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (created && address) {
    const link = `${window.location.origin}/pay/${created.id}`;
    const share = typeof navigator !== "undefined" && "share" in navigator;
    return (
      <section className="mx-auto w-full max-w-[600px] px-4 pb-16 pt-8 sm:px-6" aria-labelledby="created-title">
        <h1 id="created-title" className={ui.h1}>
          Your pay request is ready.
        </h1>
        <p className="mt-3 text-[17px] leading-7 text-ink/85">
          Your request for {formatQor(created.amountUqor)} is on chain.{" "}
          <a className={ui.link} href={explorerTxUrl(created.hash)} target="_blank" rel="noreferrer">
            View the transaction ↗
          </a>{" "}
          (switch the explorer to Testnet).
        </p>
        <div className="mt-8">
          <Ticket
            id={created.id}
            amount={formatQor(created.amountUqor)}
            note={created.note}
            expiry={created.expiry}
            payee={<AddressFull address={address} />}
            stub={
              <div className="flex flex-col items-center text-center">
                <RequestQr link={link} />
                <p className="mono mt-2 text-[15px] text-ink [overflow-wrap:anywhere]">
                  <Link to={`/pay/${created.id}`} className="underline underline-offset-4">
                    {link}
                  </Link>
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <CopyButton text={link} label="Copy link" />
                  {share && (
                    <button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-ink/20 bg-card px-4 text-sm font-semibold text-ink hover:border-ink" onClick={() => void navigator.share({ url: link }).catch(() => undefined)}>
                      <Share2 aria-hidden="true" className="h-4 w-4" />
                      Share
                    </button>
                  )}
                </div>
                <p className="mt-4 text-sm leading-5 text-muted">
                  Share this link or QR code. It holds only the request number; the amount, note and your address are read from the contract, so nobody can
                  edit them.
                </p>
              </div>
            }
          />
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-wide px-4 pb-16 pt-8 sm:px-6" aria-labelledby="request-title">
      <h1 id="request-title" className={ui.h1}>
        Request a payment
      </h1>
      <p className="mt-3 max-w-2xl text-[17px] leading-7 text-ink/85">
        Sign the amount, a note and an expiry with your post-quantum key. The contract checks the signature and stores the request; you get a short link and a
        QR code to share.
      </p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1fr] lg:items-start">
        <form
          className={`${ui.card} p-5 sm:p-7`}
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label htmlFor={amountId} className={ui.label}>
            Amount
          </label>
          <div className="relative">
            <input
              id={amountId}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="25"
              inputMode="decimal"
              autoComplete="off"
              className={`${ui.input} mono pr-16 text-lg`}
            />
            <span className="mono pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">QOR</span>
          </div>

          <label htmlFor={noteId} className={`${ui.label} mt-5`}>
            Note
          </label>
          <input id={noteId} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Logo design, invoice 42…" className={ui.input} aria-describedby={`${noteId}-count`} />
          <p id={`${noteId}-count`} className={`${ui.hint} ${bytes > MAX_NOTE_BYTES ? "font-semibold text-danger" : ""}`}>
            {bytes} / {MAX_NOTE_BYTES} bytes
          </p>

          <fieldset className="mt-5">
            <legend className={ui.label}>Valid for</legend>
            <div className="flex flex-wrap gap-2">
              {LIFETIMES.map((l, i) => (
                <label key={l.label} className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold ${lifetime === i ? "border-ink bg-lime text-ink" : "border-line-strong bg-card text-ink"}`}>
                  <input type="radio" name="lifetime" className="sr-only" checked={lifetime === i} onChange={() => setLifetime(i)} />
                  {l.label}
                </label>
              ))}
            </div>
            <p className={ui.hint}>Until {formatDateTime(previewExpiry)}</p>
          </fieldset>

          <div className="mt-5">
            <p className={ui.label}>Paid to</p>
            {address ? <AddressFull address={address} /> : <p className="text-[15px] text-muted">Your connected QoreX account.</p>}
          </div>

          {address && claims.data && claims.data.length === 0 && (
            <p className="mt-4 rounded-2xl bg-neutral-tint px-4 py-3 text-[15px] text-ink">
              Your payers won't see a verified name.{" "}
              <Link to="/claim" className={ui.link}>
                Claim your name first →
              </Link>
            </p>
          )}

          <div className="mt-6">
            {address ? (
              <button type="submit" className={`${ui.primary} w-full`} disabled={busy || !amount}>
                {busy ? "Waiting for QoreX…" : "Sign and create the request"}
              </button>
            ) : (
              <>
                <WalletButton className="w-full justify-center min-h-12" />
                <p className={ui.hint}>Connect QoreX to create a request.</p>
              </>
            )}
            <p className={ui.hint}>QoreX asks for a signature, then one transaction.</p>
          </div>
          {error && <Notice kind="error">{error}</Notice>}
        </form>

        <div>
          <p className={`${ui.eyebrow} mb-3`}>What your payer sees</p>
          <Ticket
            preview
            amount={previewAmount(amount)}
            note={note}
            expiry={previewExpiry}
            payee={address ? <AddressFull address={address} native={false} /> : <p className="text-[15px] text-muted">Your address, in full.</p>}
            stub={
              <p className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-neutral-tint text-[15px] font-semibold text-muted">
                Pay {previewAmount(amount)} with QoreX
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </p>
            }
          />
        </div>
      </div>
    </section>
  );
}
