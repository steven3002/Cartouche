import { useState } from "react";
import { Link } from "react-router-dom";
import type { Hex } from "viem";
import { useAccount } from "wagmi";

import { explorerTxUrl } from "../../chain/rest.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { Notice } from "../../ui/Notice.js";
import { Refusal, REFUSALS, refusalFor } from "../../ui/refusals.js";
import {
  claimExpiry,
  claimText,
  dnsRecordName,
  dnsRecordValue,
  newNonce,
  normalizeHandle,
  PLATFORM_DOMAIN,
  PLATFORM_GITHUB,
  type ClaimFields,
  type Platform,
} from "./claimText.js";
import { hasClaimRecord, lookupClaimRecords } from "./dnsTxt.js";
import { checkGist, fetchGist, parseGistId } from "./githubGist.js";
import { registryAddress, requirePqKey, sendClaim, signClaim } from "./publishClaim.js";

type Step = "form" | "proof" | "ready" | "done";

const box = { border: "1px solid #d0d5dd", borderRadius: 6, padding: "1rem", margin: "1rem 0" } as const;
const mono = { fontFamily: "ui-monospace, Menlo, Consolas, monospace", wordBreak: "break-all" } as const;

export function ClaimPage() {
  const { address } = useAccount();
  const [platform, setPlatform] = useState<Platform>(PLATFORM_GITHUB);
  const [handleInput, setHandleInput] = useState("");
  const [gistInput, setGistInput] = useState("");
  const [step, setStep] = useState<Step>("form");
  const [fields, setFields] = useState<ClaimFields>();
  const [signature, setSignature] = useState<Hex>();
  const [result, setResult] = useState<{ id: bigint; hash: Hex }>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setError(undefined);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(refusalFor(e));
    } finally {
      setBusy(false);
    }
  }

  const sign = () =>
    run(async () => {
      if (!address) throw new Refusal("Connect QoreX first.");
      const next: ClaimFields = {
        registry: registryAddress(),
        platform,
        handle: normalizeHandle(handleInput),
        owner: address,
        nonce: newNonce(),
        expiry: claimExpiry(BigInt(Math.floor(Date.now() / 1000))),
      };
      await requirePqKey(address);
      setSignature(await signClaim(next));
      setFields(next);
      setStep("proof");
    });

  const checkProof = () =>
    run(async () => {
      if (!fields) return;
      if (fields.platform === PLATFORM_GITHUB) {
        const verdict = checkGist(await fetchGist(parseGistId(gistInput)), fields.handle, claimText(fields));
        if (!verdict.ok) throw new Refusal(verdict.message);
      } else if (!hasClaimRecord(await lookupClaimRecords(fields.handle), fields.owner, fields.nonce)) {
        throw new Refusal(REFUSALS.dnsMissing);
      }
      setStep("ready");
    });

  const publish = () =>
    run(async () => {
      if (!fields || !signature) return;
      setResult(await sendClaim(fields, signature));
      setStep("done");
    });

  return (
    <section className="legacy-page">
      <h1>Claim an identity</h1>
      <p>
        Link your QoreChain address to a GitHub account or a domain. You sign a short statement with your post-quantum key
        (ML-DSA-87) in QoreX, publish the statement where only you can, and the registry contract checks the signature on chain.
      </p>

      {step === "form" && (
        <div style={box}>
          <fieldset style={{ border: 0, padding: 0 }}>
            <legend>What do you want to link?</legend>
            <label>
              <input type="radio" checked={platform === PLATFORM_GITHUB} onChange={() => setPlatform(PLATFORM_GITHUB)} /> GitHub account
            </label>{" "}
            <label>
              <input type="radio" checked={platform === PLATFORM_DOMAIN} onChange={() => setPlatform(PLATFORM_DOMAIN)} /> Domain
            </label>
          </fieldset>
          <p>
            <label>
              {platform === PLATFORM_GITHUB ? "GitHub username" : "Domain"}{" "}
              <input
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                placeholder={platform === PLATFORM_GITHUB ? "alice" : "example.com"}
              />
            </label>
          </p>
          {address && (
            <p>
              Address: <AddressFull address={address} />
            </p>
          )}
          <button type="button" disabled={busy || !address || !handleInput} onClick={sign}>
            {busy ? "Waiting for QoreX…" : "Sign the claim in QoreX"}
          </button>
        </div>
      )}

      {step === "proof" && fields && (
        <div style={box}>
          {fields.platform === PLATFORM_GITHUB ? (
            <>
              <p>
                1. Create a <strong>public</strong> gist from the account <strong>@{fields.handle}</strong> at{" "}
                <a href="https://gist.github.com/" target="_blank" rel="noreferrer">
                  gist.github.com
                </a>{" "}
                containing exactly this text:
              </p>
              <pre style={{ ...mono, whiteSpace: "pre-wrap", background: "#f2f4f7", padding: "0.75rem" }}>{claimText(fields)}</pre>
              <button type="button" onClick={() => void navigator.clipboard?.writeText(claimText(fields))}>
                Copy the text
              </button>
              <p>
                2. Paste the gist's link here:{" "}
                <input value={gistInput} onChange={(e) => setGistInput(e.target.value)} placeholder="https://gist.github.com/…" style={{ width: "100%", maxWidth: "32rem", boxSizing: "border-box" }} />
              </p>
            </>
          ) : (
            <>
              <p>Add this TXT record to your domain's DNS:</p>
              <p>
                Name: <code style={mono}>{dnsRecordName(fields.handle)}</code>
                <br />
                Value: <code style={mono}>{dnsRecordValue(fields.owner, fields.nonce)}</code>
              </p>
            </>
          )}
          <button type="button" disabled={busy || (fields.platform === PLATFORM_GITHUB && !gistInput)} onClick={checkProof}>
            {busy ? "Checking…" : fields.platform === PLATFORM_GITHUB ? "Check the gist" : "Check the DNS record"}
          </button>
        </div>
      )}

      {step === "ready" && fields && (
        <div style={box}>
          <Notice kind="ok">The proof is in place. Publish the claim: QoreX asks you to approve one transaction.</Notice>
          <button type="button" disabled={busy} onClick={publish}>
            {busy ? "Publishing…" : "Publish the claim on chain"}
          </button>
        </div>
      )}

      {step === "done" && fields && result && (
        <div style={box}>
          <Notice kind="ok">
            Claim {result.id.toString()} is on chain.{" "}
            <a href={explorerTxUrl(result.hash)} target="_blank" rel="noreferrer">
              View the transaction
            </a>{" "}
            (switch the explorer to Testnet).
          </Notice>
          <Link to={`/@${fields.handle}`}>Open your profile at /@{fields.handle}</Link>
        </div>
      )}

      {error && <Notice kind="error">{error}</Notice>}
    </section>
  );
}
