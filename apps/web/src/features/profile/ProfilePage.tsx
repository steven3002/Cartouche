import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";

import { CartoucheSkeleton } from "../../ui/CartoucheCard.js";
import { CopyButton } from "../../ui/CopyButton.js";
import { REFUSALS } from "../../ui/refusals.js";
import { LoadError, NotFoundPanel } from "../../ui/StatePanel.js";
import { ui } from "../../ui/styles.js";
import { ClaimsView } from "../check/ClaimsView.js";
import { claimIdsFor } from "../check/registryReads.js";

/** `/@<something that can't be a handle>`: not a profile, and nothing was read from the chain. */
export function ProfileNotFound({ handle }: { handle: string }) {
  return (
    <section className={ui.page}>
      <NotFoundPanel title="That isn't a profile.">
        <p className="[overflow-wrap:anywhere]">
          Profiles are GitHub usernames or domains, like /@alice or /@example.com, and “{handle.length > 40 ? `${handle.slice(0, 40)}…` : handle}” can't be
          one: they use only letters, digits, dots and hyphens.
        </p>
      </NotFoundPanel>
    </section>
  );
}

/** The public page at /@handle: every claim made for that GitHub username or domain, checked now. */
export function ProfilePage({ handle }: { handle: string }) {
  const ids = useQuery({ queryKey: ["ids", handle], queryFn: () => claimIdsFor(handle) });
  // A handle that can't be a GitHub username or domain is not a profile; a valid one with no claims is just empty.
  if (ids.error instanceof Error && ids.error.message === REFUSALS.badHandle) return <ProfileNotFound handle={handle} />;
  return (
    <section className={ui.page} aria-labelledby="profile-title">
      <p className={ui.eyebrow}>Public profile · QoreChain testnet</p>
      <h1 id="profile-title" className={`${ui.h1} mt-2 [overflow-wrap:anywhere]`}>
        <span className="mono text-[34px] font-bold sm:text-[44px]">@{handle}</span>
      </h1>
      <p className="mt-3 text-[17px] leading-7 text-ink/85">Claims published for {handle}, each checked again as this page loads.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <CopyButton text={window.location.href} label="Copy profile link" />
      </div>

      <div className="mt-4">
        {ids.isLoading && <CartoucheSkeleton />}
        {ids.error ? <LoadError error={ids.error} what={`@${handle}'s claims`} onRetry={() => ids.refetch()} compact /> : ids.data && <ClaimsView ids={ids.data} />}
      </div>

      <details className={`${ui.card} group mt-8 p-5`}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-base font-bold text-ink [&::-webkit-details-marker]:hidden">
          How this is checked
          <ChevronDown aria-hidden="true" className="h-5 w-5 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3 space-y-3 text-[15px] leading-6 text-muted">
          <p>
            A claim shows “Quantum-safe verified” only when its ML-DSA-87 signature was checked on chain, it is neither revoked nor expired, the owner
            still has the same key, and its proof was found just now.
          </p>
          <p>Anyone can publish a claim naming any handle; only the one whose proof is live counts.</p>
        </div>
      </details>

      <p className="mt-8">
        <Link className={ui.link} to={`/check?q=${encodeURIComponent(handle)}`}>
          Check another address or handle
        </Link>
      </p>
    </section>
  );
}
