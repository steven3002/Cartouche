import { useQuery } from "@tanstack/react-query";
import { detectQorex, nativeAddress } from "bowline";
import { ExternalLink, LoaderCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { useParams } from "react-router-dom";
import { zeroAddress, type Address } from "viem";
import { readContract } from "wagmi/actions";

import { payRequestsAbi, payRequestsAddress } from "../../chain/generated/contracts.js";
import { EVM_CHAIN_ID, explorerAddressUrl, explorerTxUrl } from "../../chain/rest.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { CartoucheSkeleton } from "../../ui/CartoucheCard.js";
import { Notice } from "../../ui/Notice.js";
import { actionErrorText } from "../../ui/loadError.js";
import { Refusal, REFUSALS } from "../../ui/refusals.js";
import { LoadError } from "../../ui/StatePanel.js";
import { ui } from "../../ui/styles.js";
import { Stamp, Ticket } from "../../ui/Ticket.js";
import { config } from "../../wagmi.js";
import { ClaimsView, ConflictNotice } from "../check/ClaimsView.js";
import type { HandleConflict } from "../check/handleConflict.js";
import { claimIdsFor } from "../check/registryReads.js";
import { knownAddresses, normalizeAddress, rememberAddress } from "../lookalike/history.js";
import { LookalikeGate } from "../lookalike/LookalikeGate.js";
import { formatQor, paymentMemo } from "../pay-request/requestText.js";
import { MalformedPayLink, PayRequestError } from "./PayRequestStates.js";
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

function shortDate(timestamp: string): string {
  const d = new Date(timestamp);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function Shell({ children }: { children: React.ReactNode }) {
  return <section className="mx-auto w-full max-w-[600px] px-4 pb-16 pt-8 sm:px-6">{children}</section>;
}

const checkbox = "mt-1 h-5 w-5 shrink-0 accent-[#12160F]";
const tick = "my-3 flex min-h-11 items-start gap-3 text-[15px] leading-6 text-ink";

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
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<string>();
  const onBlocked = useCallback((b: boolean) => setBlocked(b), []);

  if (id === undefined)
    return (
      <Shell>
        <MalformedPayLink raw={idParam} />
      </Shell>
    );
  // An error wins over data read earlier: old terms are never shown as current.
  if (request.error)
    return (
      <Shell>
        <PayRequestError raw={idParam} error={request.error} onRetry={() => request.refetch()} />
      </Shell>
    );
  if (!request.data || !payee)
    return (
      <Shell>
        <CartoucheSkeleton label={`Reading pay request ${idParam} from the chain…`} />
      </Shell>
    );

  const r = request.data;
  const expired = r.expiry <= BigInt(Math.floor(Date.now() / 1000));
  const paid = payStatus.state === "paid";
  const unknown = payStatus.state === "unknown";
  const checking = payStatus.state === "checking";
  const history = knownAddresses(localStorage);
  const known = history.map((k) => k.address);
  const firstTime = !known.includes(normalizeAddress(payee));
  const qorexPresent = detectQorex().present;
  const amount = formatQor(r.amountUqor);

  const pay = async () => {
    setError(undefined);
    setBusy(true);
    try {
      const result = await sendPayment(payee, r.amountUqor, r.id, payRequestsAddress as Address);
      rememberAddress(payee, "paid", localStorage);
      setSent(result.txHash);
      await payStatus.refetch();
    } catch (e) {
      setError(actionErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const stamp = expired ? (
    <Stamp kind="expired" date={new Date(Number(r.expiry) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} />
  ) : paid ? (
    <Stamp kind="paid" date={payStatus.payments[0] ? shortDate(payStatus.payments[0].timestamp) : undefined} />
  ) : undefined;

  const identity = (
    <>
      <AddressFull address={payee} />
      {blocked && (
        <p className="mt-3 rounded-2xl bg-neutral-tint px-4 py-3 text-[15px] text-muted">
          The payee's identity is hidden while the warning below is open, so a look-alike can't borrow a verified name.
        </p>
      )}
      {/* Kept mounted while hidden, so a handle with several owners is still found and reported. */}
      <div hidden={blocked}>{ids.error ? (
          <LoadError error={ids.error} what="the payee's identity" onRetry={() => ids.refetch()} compact />
        ) : ids.data ? (
          <ClaimsView ids={ids.data} onConflicts={setConflicts} compact />
        ) : (
          <CartoucheSkeleton label="Reading the payee's identity…" />
        )}</div>
    </>
  );

  const stub = (
    <div>
      {paid && (
        <div className="mb-4 rounded-2xl bg-sage px-4 py-3" role="status">
          <p className="text-[15px] font-bold text-ink">Paid.</p>
          <ul className="mt-1 space-y-1 text-sm">
            {payStatus.payments.map((p) => (
              <li key={p.txHash}>
                <a className={ui.link} href={explorerTxUrl(p.txHash)} target="_blank" rel="noreferrer">
                  {formatQor(p.amountUqor)} at height {p.height} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {expired ? (
        <Notice kind="error">{REFUSALS.requestExpired}</Notice>
      ) : (
        <LookalikeGate address={payee} known={known} history={history} onBlocked={onBlocked}>
          {conflicts.map((c) => (
            <ConflictNotice key={`${c.platform}:${c.handle}`} conflict={c} />
          ))}
          {conflicts.length > 0 && (
            <label className={tick}>
              <input type="checkbox" className={checkbox} checked={conflictChecked} onChange={(e) => setConflictChecked(e.target.checked)} />
              <span>I have confirmed with the person that this is their address.</span>
            </label>
          )}
          {unknown && (
            <>
              <Notice kind="warn">
                {REFUSALS.paymentUnknown}{" "}
                <a className={ui.link} href={explorerAddressUrl(nativeAddress(payee))} target="_blank" rel="noreferrer">
                  Open the payee in the explorer
                </a>{" "}
                (switch it to Testnet).
              </Notice>
              <label className={tick}>
                <input type="checkbox" className={checkbox} checked={unknownChecked} onChange={(e) => setUnknownChecked(e.target.checked)} />
                <span>I have looked, and this request is not paid yet.</span>
              </label>
            </>
          )}
          {paid && (
            <label className={tick}>
              <input type="checkbox" className={checkbox} checked={again} onChange={(e) => setAgain(e.target.checked)} />
              <span>This request is already paid. I want to pay it again.</span>
            </label>
          )}
          {firstTime && !paid && <p className="mb-3 text-[15px] leading-6 text-muted">First payment to this address? Check it matches what the person gave you.</p>}
          <button
            type="button"
            className={`${ui.primary} w-full`}
            disabled={busy || checking || (paid && !again) || (unknown && !unknownChecked) || (conflicts.length > 0 && !conflictChecked)}
            onClick={pay}
          >
            {(busy || checking) && <LoaderCircle aria-hidden="true" className="h-4 w-4" />}
            {busy ? "Waiting for QoreX…" : checking ? "Checking whether it is already paid…" : `Pay ${amount} with QoreX`}
          </button>
          {!qorexPresent && <p className="mt-2 text-sm text-muted">{REFUSALS.qorexMissing}</p>}
          <p className="mt-3 text-sm leading-5 text-muted [overflow-wrap:anywhere]">
            A native QOR transfer, signed by QoreX with both your classical and your post-quantum key, with the memo{" "}
            <span className="mono text-ink">{paymentMemo(payRequestsAddress as Address, r.id)}</span>.
          </p>
        </LookalikeGate>
      )}
      {sent && (
        <Notice kind="ok">
          Sent. Looking for your payment on chain… Saved to your known addresses on this device.{" "}
          <a className={ui.link} href={explorerTxUrl(sent)} target="_blank" rel="noreferrer">
            View the transaction <ExternalLink aria-hidden="true" className="inline h-3.5 w-3.5" />
          </a>{" "}
          (switch the explorer to Testnet).
        </Notice>
      )}
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );

  return (
    <Shell>
      <h1 className="sr-only">Pay request {r.id.toString()}</h1>
      <Ticket id={r.id} amount={amount} note={r.note} payee={identity} expiry={r.expiry} stamp={stamp} stub={stub} />
    </Shell>
  );
}
