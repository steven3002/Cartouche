import { ArrowUpRight, ChevronDown, Globe, UserRound } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { Hex } from "viem";
import { useAccount } from "wagmi";

import { WalletButton } from "../../app/WalletButton.js";
import { explorerTxUrl } from "../../chain/rest.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { CopyButton } from "../../ui/CopyButton.js";
import { Notice } from "../../ui/Notice.js";
import { actionErrorText } from "../../ui/loadError.js";
import { Refusal, REFUSALS } from "../../ui/refusals.js";
import { StepTracker } from "../../ui/StepTracker.js";
import { ui } from "../../ui/styles.js";
import { ClaimsView } from "../check/ClaimsView.js";
import { formatDate } from "../check/checkRows.js";
import { clearClaimSession, loadClaimSession, saveClaimSession } from "./claimSession.js";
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

const STEPS = ["Connect", "Sign", "Publish proof", "Record on chain"] as const;

function subjectOf(platform: Platform, handle: string): string {
  return platform === PLATFORM_GITHUB ? `github.com/${handle || "you"}` : handle || "example.com";
}

function Panel({ title, step, children }: { title: string; step: number; children: React.ReactNode }) {
  return (
    <div className={`${ui.card} mt-6 p-5 sm:p-7`}>
      <p className={ui.eyebrow}>Step {step} of 4</p>
      <h2 className="mt-1 text-[22px] font-bold leading-7 text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function RecordRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-sage px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wide text-muted">{label}</p>
        <p className="mono text-[15px] text-ink [overflow-wrap:anywhere]">{value}</p>
      </div>
      <CopyButton text={value} />
    </div>
  );
}

export function ClaimPage() {
  const { address } = useAccount();
  const [params] = useSearchParams();
  const [platform, setPlatform] = useState<Platform>(params.get("platform") === "domain" ? PLATFORM_DOMAIN : PLATFORM_GITHUB);
  const [handleInput, setHandleInput] = useState(params.get("handle") ?? "");
  const [gistInput, setGistInput] = useState("");
  const [step, setStep] = useState<Step>("form");
  const [fields, setFields] = useState<ClaimFields>();
  const [signature, setSignature] = useState<Hex>();
  const [result, setResult] = useState<{ id: bigint; hash: Hex }>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const handleId = useId();
  const gistId = useId();

  // Pick up a flow left half-way (for example after a refresh while creating the gist).
  useEffect(() => {
    if (step !== "form" || !address) return;
    const saved = loadClaimSession(sessionStorage, address, BigInt(Math.floor(Date.now() / 1000)));
    if (!saved) return;
    setFields(saved.fields);
    setSignature(saved.signature);
    setPlatform(saved.fields.platform);
    setHandleInput(saved.fields.handle);
    setStep(saved.step);
  }, [address]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if ((step === "proof" || step === "ready") && fields && signature) saveClaimSession(sessionStorage, { step, fields, signature });
    if (step === "done") clearClaimSession(sessionStorage);
  }, [step, fields, signature]);

  async function run(action: () => Promise<void>) {
    setError(undefined);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(actionErrorText(e));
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

  const startAgain = () => {
    clearClaimSession(sessionStorage);
    setFields(undefined);
    setSignature(undefined);
    setGistInput("");
    setError(undefined);
    setStep("form");
  };

  const current = step === "done" ? 4 : step === "ready" ? 3 : step === "proof" ? 2 : address ? 1 : 0;
  const previewExpiry = claimExpiry(BigInt(Math.floor(Date.now() / 1000)));
  let previewHandle = "";
  try {
    previewHandle = handleInput ? normalizeHandle(handleInput) : "";
  } catch {
    previewHandle = "";
  }

  return (
    <section className={ui.page} aria-labelledby="claim-title">
      <h1 id="claim-title" className={ui.h1}>
        Claim your name
      </h1>
      <p className="mt-3 text-[17px] leading-7 text-ink/85">
        Link your QoreChain address to a GitHub account or a domain. It takes one signature in QoreX and one transaction, and nothing is spent but the
        transaction fee.
      </p>
      <div className="mt-6">
        <StepTracker steps={STEPS} current={current} />
      </div>

      {step === "form" && !address && (
        <Panel title="Connect QoreX" step={1}>
          <p className="text-[15px] leading-6 text-ink">QoreX holds your post-quantum key. Cartouche asks it for a signature; it never sees your key.</p>
          <div className="mt-5">
            <WalletButton className="min-h-12" />
          </div>
        </Panel>
      )}

      {step === "form" && address && (
        <Panel title="Sign the statement" step={2}>
          <fieldset>
            <legend className={ui.label}>What do you want to link?</legend>
            <div className="flex flex-wrap gap-2">
              {[
                { p: PLATFORM_GITHUB as Platform, label: "GitHub account", Icon: UserRound },
                { p: PLATFORM_DOMAIN as Platform, label: "Domain", Icon: Globe },
              ].map(({ p, label, Icon }) => (
                <label
                  key={label}
                  className={`inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border px-5 text-[15px] font-semibold ${platform === p ? "border-ink bg-lime text-ink" : "border-line-strong bg-card text-ink"}`}
                >
                  <input type="radio" name="platform" className="sr-only" checked={platform === p} onChange={() => setPlatform(p)} />
                  <Icon aria-hidden="true" className="h-4 w-4" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor={handleId} className={`${ui.label} mt-5`}>
            {platform === PLATFORM_GITHUB ? "GitHub username" : "Domain"}
          </label>
          <input
            id={handleId}
            value={handleInput}
            onChange={(e) => setHandleInput(e.target.value)}
            placeholder={platform === PLATFORM_GITHUB ? "alice…" : "example.com…"}
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            className={`${ui.input} mono`}
          />

          <div className="mt-5 rounded-2xl bg-sage px-4 py-4">
            <p className="text-sm font-semibold text-muted">You'll sign:</p>
            <p className="mt-1 text-[17px] leading-7 text-ink">
              “<span className="mono font-bold">{subjectOf(platform, previewHandle)}</span> controls this address until {formatDate(previewExpiry)}”
            </p>
            <div className="mt-2">
              <AddressFull address={address} />
            </div>
          </div>

          <button type="button" className={`${ui.primary} mt-6 w-full sm:w-auto`} disabled={busy || !handleInput} onClick={sign}>
            {busy ? "Waiting for QoreX…" : "Sign in QoreX"}
          </button>
          <p className={ui.hint}>QoreX asks for one signature. The exact text is shown in the next step.</p>
        </Panel>
      )}

      {step === "proof" && fields && (
        <Panel title={fields.platform === PLATFORM_GITHUB ? "Publish the proof in a gist" : "Publish the proof in DNS"} step={3}>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-sage px-3 py-1 text-sm font-semibold text-ink">Signed ✓</p>
          {fields.platform === PLATFORM_GITHUB ? (
            <ol className="space-y-5 text-[15px] leading-6 text-ink">
              <li>
                <p>
                  <strong>1.</strong> Create a <strong>public</strong> gist from <span className="mono font-bold">@{fields.handle}</span>.
                </p>
                <a className={`${ui.secondary} mt-2`} href="https://gist.github.com/" target="_blank" rel="noreferrer">
                  Open gist.github.com
                  <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                </a>
              </li>
              <li>
                <p>
                  <strong>2.</strong> Paste exactly this text into it. The text is public and not secret.
                </p>
                <pre className="mono mt-2 whitespace-pre-wrap rounded-2xl bg-sage p-4 text-[13px] leading-5 text-ink [overflow-wrap:anywhere]">{claimText(fields)}</pre>
                <div className="mt-2">
                  <CopyButton text={claimText(fields)} label="Copy the text" />
                </div>
              </li>
              <li>
                <label htmlFor={gistId}>
                  <strong>3.</strong> Paste the gist's link here.
                </label>
                <input
                  id={gistId}
                  value={gistInput}
                  onChange={(e) => setGistInput(e.target.value)}
                  placeholder="https://gist.github.com/…"
                  autoComplete="off"
                  className={`${ui.input} mt-2`}
                />
              </li>
            </ol>
          ) : (
            <div className="space-y-3">
              <p className="text-[15px] leading-6 text-ink">Add this TXT record to your domain's DNS.</p>
              <RecordRow label="Name" value={dnsRecordName(fields.handle)} />
              <RecordRow label="Type" value="TXT" />
              <RecordRow label="Value" value={dnsRecordValue(fields.owner, fields.nonce)} />
              <p className={ui.hint}>Add it at the company that hosts your DNS. Changes can take a few minutes to appear.</p>
            </div>
          )}
          <details className="mt-5 text-sm text-muted">
            <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1 font-semibold text-ink">
              The exact text you signed
              <ChevronDown aria-hidden="true" className="h-4 w-4" />
            </summary>
            <p className="mono mt-1 [overflow-wrap:anywhere]">{claimText(fields)}</p>
          </details>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={ui.primary} disabled={busy || (fields.platform === PLATFORM_GITHUB && !gistInput)} onClick={checkProof}>
              {busy ? "Checking…" : fields.platform === PLATFORM_GITHUB ? "Check the gist" : "Check the DNS record"}
            </button>
            <button type="button" className={ui.quiet} onClick={startAgain}>
              Start again
            </button>
          </div>
        </Panel>
      )}

      {step === "ready" && fields && (
        <Panel title="Record the claim on chain" step={4}>
          <Notice kind="ok">The proof is in place.</Notice>
          <p className="text-[15px] leading-6 text-ink">This writes your claim to QoreChain testnet in one transaction. You can revoke it later.</p>
          <button type="button" className={`${ui.primary} mt-5 w-full sm:w-auto`} disabled={busy} onClick={publish}>
            {busy ? "Waiting for QoreX…" : "Publish the claim"}
          </button>
        </Panel>
      )}

      {step === "done" && fields && result && (
        <div className="mt-6">
          <h2 className="text-[22px] font-bold text-ink">Your claim is on chain.</h2>
          <p className="mt-1 text-[15px] text-muted">
            Claim {result.id.toString()} ·{" "}
            <a className={ui.link} href={explorerTxUrl(result.hash)} target="_blank" rel="noreferrer">
              View the transaction ↗
            </a>{" "}
            (switch the explorer to Testnet)
          </p>
          <ClaimsView ids={[result.id]} />
          <div className="flex flex-wrap gap-2">
            <Link className={ui.primary} to={`/@${fields.handle}`}>
              Open your profile
            </Link>
            <CopyButton text={`${window.location.origin}/@${fields.handle}`} label="Copy profile link" className="min-h-12" />
            <Link className={ui.secondary} to="/request">
              Create a pay request
            </Link>
          </div>
        </div>
      )}

      {error && <Notice kind="error">{error}</Notice>}
    </section>
  );
}
