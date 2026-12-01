import { useQuery } from "@tanstack/react-query";
import { nativeAddress } from "bowline";
import { ArrowRight, ArrowUpRight, BadgeCheck, FlaskConical, KeyRound, ReceiptText, ScanSearch } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import { cartoucheRegistryAddress, payRequestsAddress } from "../../chain/generated/contracts.js";
import { explorerAddressUrl } from "../../chain/rest.js";
import { AddressDiff } from "../../ui/AddressDiff.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { CartoucheSkeleton } from "../../ui/CartoucheCard.js";
import { Notice } from "../../ui/Notice.js";
import { refusalFor } from "../../ui/refusals.js";
import { ui } from "../../ui/styles.js";
import { DemoChip } from "../../ui/TestnetChip.js";
import { SOURCE_URL } from "../../app/Layout.js";
import { ClaimsView } from "../check/ClaimsView.js";
import { LookupForm } from "../check/LookupForm.js";
import { claimIdsFor } from "../check/registryReads.js";
import { formatQor } from "../pay-request/requestText.js";
import { loadRequest } from "../payment/PayPage.js";

/** The live sample: the owner's own GitHub claim, and a pay request whose payee is that verified address. */
export const SAMPLE_HANDLE = "steven3002";
export const SAMPLE_REQUEST = 2n;

/** Demo addresses for the problem strip: made up for illustration, never on chain. */
const DEMO_KNOWN = "0x7a3f1e0944bd9c0e61f2aa380d57b2e41c6a9c21";
const DEMO_FAKE = "0x7a3fd8c207aaf9133b6de4c059a17f22c0d89c21";

const CYLAB = "https://cylab.cmu.edu/news/2026/01/07-blockchain-address-poisoning.html";
const PAPER = "https://www.usenix.org/system/files/usenixsecurity25-tsuchiya.pdf";
const QOREX_ISSUE = "https://github.com/qorechain/qorex-integrations/issues/1";

function HeroCard() {
  const ids = useQuery({ queryKey: ["ids", SAMPLE_HANDLE], queryFn: () => claimIdsFor(SAMPLE_HANDLE), enabled: Boolean(cartoucheRegistryAddress) });
  if (!cartoucheRegistryAddress) return <Notice kind="info">Demo data: the contracts are not deployed on this network yet.</Notice>;
  if (ids.error) return <Notice kind="error">{refusalFor(ids.error)}</Notice>;
  if (!ids.data) return <CartoucheSkeleton />;
  return <ClaimsView ids={ids.data} compact verifiedOnly />;
}

function Section({ id, eyebrow, title, children, className = "" }: { id: string; eyebrow: string; title: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`mx-auto max-w-wide px-4 sm:px-6 ${className}`}>
      <p className={ui.eyebrow}>{eyebrow}</p>
      <h2 id={id} className={`${ui.h2} mt-3 max-w-3xl`}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Step({ n, title, icon, children }: { n: number; title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <li className={`${ui.card} flex flex-col p-6`}>
      <div className="flex items-center justify-between">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime text-base font-bold text-ink">{n}</span>
        <span className="text-ink" aria-hidden="true">
          {icon}
        </span>
      </div>
      <h3 className="mt-5 text-xl font-bold text-ink">{title}</h3>
      <p className="mt-2 text-[15px] leading-6 text-muted">{children}</p>
    </li>
  );
}

function TryCard({ to, title, label, live, children }: { to: string; title: string; label: string; live: boolean; children: ReactNode }) {
  return (
    <li className="group relative flex flex-col rounded-card border border-ink/10 bg-white/80 p-6 shadow-soft backdrop-blur-md transition-shadow hover:shadow-card">
      {live ? (
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-xs font-bold text-ink">
          <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden="true" />
          Live testnet data
        </span>
      ) : (
        <DemoChip>Demo · nothing is sent</DemoChip>
      )}
      <h3 className="mt-4 text-xl font-bold text-ink">{title}</h3>
      <div className="mt-2 flex-1 text-[15px] leading-6 text-muted">{children}</div>
      <Link to={to} className={`${ui.secondary} mt-5 w-full after:absolute after:inset-0 after:rounded-card`}>
        {label}
        <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}

function RequestSummary() {
  const req = useQuery({ queryKey: ["request", SAMPLE_REQUEST.toString()], queryFn: () => loadRequest(SAMPLE_REQUEST), enabled: Boolean(payRequestsAddress) });
  return (
    <>
      <span className="mono text-ink">/pay/{SAMPLE_REQUEST.toString()}</span>
      {req.data && <span className="mono text-ink"> · {formatQor(req.data.amountUqor)}</span>}
      <span className="block">The terms come from the contract. Paying needs QoreX; looking doesn't.</span>
    </>
  );
}

export function LandingPage() {
  const navigate = useNavigate();
  const deployed = Boolean(cartoucheRegistryAddress && payRequestsAddress);
  return (
    <div className="pb-8">
      {/* Hero: the promise, the lookup, and the product itself, live. */}
      <section aria-labelledby="hero-title" className="mx-auto grid max-w-wide items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:pt-16">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-card px-3 py-1.5 text-[13px] font-semibold text-ink shadow-soft">
            <BadgeCheck aria-hidden="true" className="h-4 w-4 text-verified" />
            Identity checks for QoreChain addresses
          </p>
          <h1 id="hero-title" className="mt-6 font-display text-[52px] leading-[0.98] tracking-[-0.015em] text-ink sm:text-[72px] lg:text-[84px]">
            Know who you're <em className="italic">paying.</em>
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-7 text-ink/85 sm:text-lg">
            Cartouche links a QoreChain address to a GitHub account or a domain with a quantum-safe signature, re-checks it live, and stops look-alike
            addresses before you pay.
          </p>
          <div className="mt-8 max-w-xl">
            <LookupForm size="lg" onSubmit={(q) => navigate(q ? `/check?q=${encodeURIComponent(q)}` : "/check")} />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to="/claim" className={ui.secondary}>
              Claim your name
            </Link>
            <Link to={`/@${SAMPLE_HANDLE}`} className={`${ui.quiet} min-h-12 px-4 text-[15px]`}>
              See a live profile
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 rounded-[48px] lg:-inset-6 opacity-90 blur-2xl"
            style={{ background: "radial-gradient(60% 60% at 60% 40%, rgba(215,247,110,0.75) 0%, rgba(185,232,56,0.25) 45%, rgba(250,249,245,0) 75%)" }}
          />
          <p className="mb-1 flex items-center gap-2 text-[13px] font-semibold text-ink">
            <span className="h-2 w-2 rounded-full bg-lime-deep" aria-hidden="true" />
            {deployed ? `Live on QoreChain testnet: /@${SAMPLE_HANDLE}, checked as you load this page` : "Demo data, not on chain"}
          </p>
          <HeroCard />
        </div>
      </section>

      {/* The problem, told with the second key visual on clearly labelled demo addresses. */}
      <section aria-labelledby="problem-title" className="on-dark mx-3 rounded-hero bg-ink px-5 py-14 text-white sm:mx-4 sm:px-10 sm:py-20">
        <div className="mx-auto grid max-w-wide gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-lime">The problem</p>
            <h2 id="problem-title" className="mt-3 font-display text-[38px] leading-[1.05] sm:text-[52px]">
              One look-alike address cost <em className="italic text-lime">$50 million.</em>
            </h2>
            <p className="mt-5 max-w-lg text-[16px] leading-7 text-muted-dark">
              Carnegie Mellon's CyLab counted about 270 million address-poisoning attempts against 17 million victims, and its live tracker recorded one
              successful $50 million attack on 19 December 2025. Attackers make an address that shares the first and last characters of one you use,
              because that is all most wallets show.
            </p>
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <a className="font-semibold text-white underline underline-offset-4" href={CYLAB} target="_blank" rel="noreferrer">
                CyLab, Jan 2026 ↗
              </a>
              <a className="font-semibold text-white underline underline-offset-4" href={PAPER} target="_blank" rel="noreferrer">
                USENIX Security 2025 paper ↗
              </a>
            </p>
          </div>
          <div className="rounded-panel bg-card p-5 text-ink shadow-lift sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold">What a wallet shows</p>
              <DemoChip>Demo addresses</DemoChip>
            </div>
            <div className="mono mt-3 grid gap-2 text-[17px]">
              <p className="flex items-center justify-between rounded-xl bg-sage px-4 py-2.5">
                0x7a3f…9c21 <span className="font-sans text-[13px] text-muted">the one you meant</span>
              </p>
              <p className="flex items-center justify-between rounded-xl bg-sage px-4 py-2.5">
                0x7a3f…9c21 <span className="font-sans text-[13px] text-muted">the attacker's copy</span>
              </p>
            </div>
            <p className="mb-3 mt-6 text-sm font-bold">What Cartouche shows before you pay</p>
            <AddressDiff known={DEMO_KNOWN} candidate={DEMO_FAKE} knownLabel="the one you meant" candidateLabel="the attacker's copy" />
          </div>
        </div>
      </section>

      <Section id="how-title" eyebrow="How it works" title="Three steps, each checked by the chain." className="pt-20">
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          <Step n={1} title="Claim" icon={<KeyRound className="h-6 w-6" />}>
            In QoreX, sign a short statement that your GitHub account or domain controls your address, with your post-quantum key, and publish it in a
            gist or a DNS record. The contract verifies the signature and stores the claim.
          </Step>
          <Step n={2} title="Check" icon={<ScanSearch className="h-6 w-6" />}>
            Anyone pastes an address or a name. Every proof is checked again, now: the gist or DNS record, the key, the expiry. Only a claim that passes all
            five is enclosed in a cartouche.
          </Step>
          <Step n={3} title="Pay" icon={<ReceiptText className="h-6 w-6" />}>
            Your pay link holds only a number. The amount, note and payee come from the chain, and an address that imitates one you know is held back
            until you confirm you've checked every character.
          </Step>
        </ol>
      </Section>

      <Section id="try-title" eyebrow="Try it in two minutes" title="No wallet needed to look." className="pt-20">
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          <TryCard to={`/@${SAMPLE_HANDLE}`} title="A verified profile" label="Open profile" live={deployed}>
            {deployed ? (
              <>
                <span className="mono text-ink">/@{SAMPLE_HANDLE}</span>
                <span className="block">Five checks, run again as the page loads, with a link to the proof.</span>
              </>
            ) : (
              "Available once the contracts are deployed."
            )}
          </TryCard>
          <TryCard to={`/pay/${SAMPLE_REQUEST}`} title="A pay request" label="Open request" live={deployed}>
            {deployed ? <RequestSummary /> : "Available once the contracts are deployed."}
          </TryCard>
          <TryCard to="/demo" title="The look-alike guard" label="Try the guard" live={false}>
            A real verified address and a generated copy of its ends. See the block a payer would see.
            <FlaskConical aria-hidden="true" className="mt-3 h-5 w-5 text-ink" />
          </TryCard>
        </ul>
      </Section>

      <Section id="pq-title" eyebrow="Why quantum-safe" title="Signatures that outlast classical keys." className="pt-20">
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <div className="space-y-4 text-[16px] leading-7 text-ink/85">
            <p>
              Today's QoreX pay links are signed with secp256k1 only, and a page can't verify them itself (
              <a className={ui.link} href={QOREX_ISSUE} target="_blank" rel="noreferrer">
                qorex-integrations #1 ↗
              </a>
              ). Once classical keys can be broken, such proofs could be forged.
            </p>
            <p>
              Cartouche signs every claim and pay request with ML-DSA-87 in QoreX, and the contracts check it on chain with QoreChain's pqcVerify precompile.
              Someone holding only the classical key can't publish a claim or create a request.
            </p>
          </div>
          <dl className={`${ui.card} divide-y divide-line`}>
            {[
              ["Signature", "ML-DSA-87, 4,627 bytes, checked on chain each time a claim or pay request is published"],
              ["Checked by", "the pqcVerify precompile, against the key pqcKeyStatus reports"],
              ["Key must be", "registered and possession-proven"],
              ["Replay", "chain id, contract, nonce and expiry are all signed"],
            ].map(([k, v]) => (
              <div key={k} className="grid gap-1 px-5 py-4 sm:grid-cols-[150px_1fr] sm:gap-4">
                <dt className="text-sm font-bold text-ink">{k}</dt>
                <dd className="text-[15px] text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>

      <Section id="chain-title" eyebrow="On chain" title="Check our work." className="pt-20">
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {[
            ["CartoucheRegistry", cartoucheRegistryAddress, "Identity claims"],
            ["PayRequests", payRequestsAddress, "Signed pay requests"],
          ].map(([name, address, what]) =>
            address ? (
              <li key={name} className={`${ui.card} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-ink">{name}</h3>
                  <a className={ui.quiet} href={explorerAddressUrl(nativeAddress(address))} target="_blank" rel="noreferrer">
                    Explorer
                    <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                  </a>
                </div>
                <p className="mb-3 text-sm text-muted">{what} · QoreChain testnet (chain 9800)</p>
                <AddressFull address={address} />
              </li>
            ) : null,
          )}
        </ul>
        <p className="mt-6 text-[15px] text-muted">
          The explorer opens on mainnet: switch it to Testnet. The{" "}
          <a className={ui.link} href={SOURCE_URL} target="_blank" rel="noreferrer">
            source code ↗
          </a>{" "}
          is MIT licensed.
        </p>
      </Section>
    </div>
  );
}
