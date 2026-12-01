import { keccak256, TimeoutError } from "viem";
import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ErrorBoundary } from "../../app/ErrorBoundary.js";
import { NotFound } from "../../app/NotFound.js";
import { CartoucheCard } from "../../ui/CartoucheCard.js";
import { actionErrorText } from "../../ui/loadError.js";
import { Notice } from "../../ui/Notice.js";
import { OfflineBanner } from "../../ui/OfflineBanner.js";
import { Refusal, REFUSALS } from "../../ui/refusals.js";
import { ChainUnavailable, CrashPanel } from "../../ui/StatePanel.js";
import { ui } from "../../ui/styles.js";
import type { OnChainClaim } from "../check/claimState.js";
import { MalformedPayLink, PayRequestError } from "../payment/PayRequestStates.js";
import { ProfileNotFound } from "../profile/ProfilePage.js";

/** Sample data for the previews only: never on chain. */
const SAMPLE: OnChainClaim = {
  id: 0n,
  owner: "0x7a3f1e0944bd9c0e61f2aa380d57b2e41c6a9c21",
  platform: 0,
  handle: "alice",
  nonce: 1n,
  expiry: BigInt(Math.floor(Date.now() / 1000) + 86_400 * 90),
  keyHash: keccak256("0x01"),
  publishedAt: BigInt(Math.floor(Date.now() / 1000) - 86_400),
  revoked: false,
};
const timeout = new TimeoutError({ body: {}, url: "https://example.invalid" });

function Boom(): never {
  throw new Error("Preview crash: thrown on purpose");
}

function LiveCrash() {
  const [crash, setCrash] = useState(false);
  return (
    <ErrorBoundary fallback={<CrashPanel />}>
      {crash ? <Boom /> : null}
      <button type="button" className={ui.secondary} onClick={() => setCrash(true)}>
        Throw an error here
      </button>
      <p className="mt-2 text-sm text-muted">Shows the crash page through the real error boundary (the details go to the console only).</p>
    </ErrorBoundary>
  );
}

const STATES: { id: string; title: string; page?: boolean; render: () => ReactNode }[] = [
  { id: "route-404", title: "Unknown route (404)", page: true, render: () => <NotFound /> },
  {
    id: "pay-missing",
    title: "Pay request that doesn't exist (/pay/999999)",
    render: () => <PayRequestError raw="999999" error={new Refusal(REFUSALS.requestMissing)} />,
  },
  { id: "pay-malformed", title: "Malformed pay link (/pay/abc)", render: () => <MalformedPayLink raw="abc" /> },
  { id: "profile-invalid", title: "Not a profile (/@not!a-handle)", page: true, render: () => <ProfileNotFound handle="not!a-handle" /> },
  {
    id: "unavailable",
    title: "The testnet isn't answering (whole page)",
    render: () => <PayRequestError raw="2" error={timeout} onRetry={() => new Promise((r) => setTimeout(r, 800))} />,
  },
  {
    id: "unavailable-compact",
    title: "The testnet isn't answering (inside a page)",
    render: () => <ChainUnavailable what="the payee's identity" onRetry={() => new Promise((r) => setTimeout(r, 800))} compact />,
  },
  {
    id: "card-unchecked",
    title: "A claim that couldn't be checked",
    render: () => <CartoucheCard claim={SAMPLE} error={timeout} demo />,
  },
  { id: "crash", title: "Crash page", render: () => <CrashPanel /> },
  { id: "crash-live", title: "Crash page, through the real boundary", render: () => <LiveCrash /> },
  { id: "offline", title: "Offline banner", render: () => <OfflineBanner force /> },
  { id: "action-error", title: "A wallet action the testnet didn't answer", render: () => <Notice kind="error">{actionErrorText(timeout)}</Notice> },
];

/** Every error and empty state on one page, for the owner. Development builds only (see App.tsx). */
export function StatesPage() {
  const [params] = useSearchParams();
  const only = STATES.find((s) => s.id === params.get("state"));
  if (only)
    return only.page ? (
      <>{only.render()}</>
    ) : (
      <section className={ui.page}>{only.render()}</section>
    );
  return (
    <section className={ui.page}>
      <p className={ui.eyebrow}>Development only · not in the production build</p>
      <h1 className={`${ui.h1} mt-2`}>Page states</h1>
      <p className="mt-3 text-[17px] leading-7 text-ink/85">Every error and empty state, drawn by the real components with sample data. Open one alone:</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {STATES.map((s) => (
          <li key={s.id}>
            <Link className="inline-flex min-h-10 items-center rounded-full border border-ink/20 bg-card px-3 text-sm font-semibold text-ink hover:border-ink" to={`?state=${s.id}`}>
              {s.id}
            </Link>
          </li>
        ))}
      </ul>
      {STATES.map((s) => (
        <div key={s.id} className="mt-12 border-t border-line pt-6">
          <p className={ui.eyebrow}>{s.title}</p>
          <div className="mt-4">{s.render()}</div>
        </div>
      ))}
    </section>
  );
}
