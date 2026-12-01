import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import type { Address } from "viem";

import { cartoucheRegistryAddress } from "../../chain/generated/contracts.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { CartoucheCard, CartoucheSkeleton } from "../../ui/CartoucheCard.js";
import { Notice } from "../../ui/Notice.js";
import { REFUSALS } from "../../ui/refusals.js";
import { LoadError } from "../../ui/StatePanel.js";
import type { OnChainClaim } from "./claimState.js";
import { handleKey, handleLabel, type HandleConflict } from "./handleConflict.js";
import { claimsForHandle, loadClaims } from "./registryReads.js";
import { useClaimStates } from "./useClaimStates.js";

/** The warning shown above a handle whose claims prove more than one address. */
export function ConflictNotice({ conflict }: { conflict: HandleConflict }) {
  return (
    <Notice kind="warn">
      <strong className="font-bold">{REFUSALS.handleConflict(handleLabel(conflict.platform, conflict.handle))}</strong>
      <p className="mt-3 text-sm font-semibold">Addresses with a live proof:</p>
      <ul className="mt-2 space-y-3">
        {conflict.owners.map((owner) => (
          <li key={owner} className="rounded-xl bg-card/70 px-3 py-2">
            <AddressFull address={owner} />
          </li>
        ))}
      </ul>
    </Notice>
  );
}

/**
 * One handle: loads every claim any account made for it (not only the ones being shown), so a second
 * owner with a live proof is always found, then shows the claims asked for with the settled states.
 */
function HandleGroup(props: {
  platform: number;
  handle: string;
  shown: OnChainClaim[];
  onConflict: (key: string, conflict: HandleConflict | undefined) => void;
  compact?: boolean;
  hero?: boolean;
  verifiedOnly?: boolean;
}) {
  const { platform, handle, shown, onConflict, compact, hero, verifiedOnly } = props;
  const registry = cartoucheRegistryAddress as Address;
  const all = useQuery({ queryKey: ["handle-claims", platform, handle], queryFn: () => claimsForHandle(platform, handle) });
  const claims = useMemo(() => {
    const byId = new Map<string, OnChainClaim>();
    [...(all.data ?? []), ...shown].forEach((c) => byId.set(c.id.toString(), c));
    return [...byId.values()];
  }, [all.data, shown]);
  const { states, proofs, conflicts, errors, recheck } = useClaimStates(all.data ? claims : [], registry);
  const key = handleKey({ platform, handle });
  const found = conflicts.find((c) => handleKey(c) === key);
  // The same owners give the same conflict: keep one object so the report below runs only on a real change.
  const signature = found ? found.owners.map((o) => o.toLowerCase()).sort().join(",") : "";
  const conflict = useMemo(() => found, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onConflict(key, conflict), [onConflict, key, conflict]);

  const shownIds = new Set(shown.map((c) => c.id.toString()));
  // A verified owner comes first; every other claimant is listed under its own heading, so an
  // impersonation never looks like a tie.
  const visible = claims.map((c, i) => ({ c, i })).filter(({ c }) => shownIds.has(c.id.toString()));
  const verified = visible.filter(({ i }) => states[i]?.verified);
  const others = visible.filter(({ i }) => !states[i]?.verified);
  const card = ({ c, i }: { c: OnChainClaim; i: number }) => (
    <CartoucheCard key={c.id.toString()} claim={c} state={states[i]} proof={proofs[i]} error={errors[i]} onRecheck={() => void recheck(i)} compact={compact} hero={hero} />
  );
  return (
    <>
      {conflict && <ConflictNotice conflict={conflict} />}
      {all.error ? (
        // Without every claim for this handle, a second owner can't be ruled out: show nothing as settled.
        <LoadError error={all.error} what={`the claims for ${handleLabel(platform, handle)}`} onRetry={() => all.refetch()} compact />
      ) : !all.data ? (
        shown.map((c) => <CartoucheCard key={c.id.toString()} claim={c} compact={compact} hero={hero} />)
      ) : (
        <>
          {verified.map(card)}
          {verified.length > 0 && others.length > 0 && !verifiedOnly && (
            <h3 className="mt-8 text-base font-bold text-ink">Other addresses that claim {handleLabel(platform, handle)}</h3>
          )}
          {(!verifiedOnly || verified.length === 0) && others.map(card)}
        </>
      )}
    </>
  );
}

/** Loads the claims with these ids and shows each one's settled state, grouped by handle. */
export function ClaimsView({
  ids,
  onConflicts,
  compact,
  hero,
  verifiedOnly,
}: {
  ids: readonly bigint[];
  onConflicts?: (conflicts: HandleConflict[]) => void;
  compact?: boolean;
  /** The landing-page sample: the name only in the seal, no meta row. */
  hero?: boolean;
  /** Show only verified owners when there is one (the landing hero); the conflict warning still shows. */
  verifiedOnly?: boolean;
}) {
  const claims = useQuery({ queryKey: ["claims", ids.map(String).join(",")], queryFn: () => loadClaims(ids) });
  const found = useMemo(() => new Map<string, HandleConflict | undefined>(), []);
  const report = useMemo(
    () => (key: string, conflict: HandleConflict | undefined) => {
      found.set(key, conflict);
      onConflicts?.([...found.values()].filter((c): c is HandleConflict => c !== undefined));
    },
    [found, onConflicts],
  );

  const groups = useMemo(() => {
    const map = new Map<string, { platform: number; handle: string; shown: OnChainClaim[] }>();
    [...(claims.data ?? [])].reverse().forEach((c) => {
      const entry = map.get(handleKey(c)) ?? { platform: c.platform, handle: c.handle, shown: [] };
      entry.shown.push(c);
      map.set(handleKey(c), entry);
    });
    return [...map.values()];
  }, [claims.data]);

  if (claims.isLoading) return <CartoucheSkeleton />;
  if (claims.error) return <LoadError error={claims.error} what="these claims" onRetry={() => claims.refetch()} compact />;
  if (!groups.length)
    return (
      <Notice kind="info">
        <strong className="font-bold">No claims found.</strong> That doesn't make it unsafe: nobody has proved who controls it here.
      </Notice>
    );
  return (
    <>
      {groups.map((g) => (
        <HandleGroup key={`${g.platform}:${g.handle}`} platform={g.platform} handle={g.handle} shown={g.shown} onConflict={report} compact={compact} hero={hero} verifiedOnly={verifiedOnly} />
      ))}
    </>
  );
}
