import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import type { Address } from "viem";

import { cartoucheRegistryAddress } from "../../chain/generated/contracts.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { Notice } from "../../ui/Notice.js";
import { REFUSALS, refusalFor } from "../../ui/refusals.js";
import { ClaimCard } from "./ClaimCard.js";
import type { OnChainClaim } from "./claimState.js";
import { handleKey, handleLabel, type HandleConflict } from "./handleConflict.js";
import { claimsForHandle, loadClaims } from "./registryReads.js";
import { useClaimStates } from "./useClaimStates.js";

/** The warning shown above a handle whose claims prove more than one address. */
export function ConflictNotice({ conflict }: { conflict: HandleConflict }) {
  return (
    <Notice kind="warn">
      <strong>{REFUSALS.handleConflict(handleLabel(conflict.platform, conflict.handle))}</strong>
      <p style={{ margin: "0.5rem 0 0" }}>Addresses with a live proof:</p>
      {conflict.owners.map((owner) => (
        <p key={owner} style={{ margin: "0.4rem 0" }}>
          <AddressFull address={owner} />
        </p>
      ))}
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
}) {
  const { platform, handle, shown, onConflict } = props;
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
  return (
    <>
      {all.error ? <Notice kind="error">{refusalFor(all.error)}</Notice> : null}
      {conflict && <ConflictNotice conflict={conflict} />}
      {!all.data
        ? shown.map((c) => <ClaimCard key={c.id.toString()} claim={c} onRecheck={() => undefined} />)
        : claims.map((c, i) =>
            shownIds.has(c.id.toString()) ? (
              <ClaimCard key={c.id.toString()} claim={c} state={states[i]} proof={proofs[i]} error={errors[i]} onRecheck={() => void recheck(i)} />
            ) : null,
          )}
    </>
  );
}

/** Loads the claims with these ids and shows each one's settled state, grouped by handle. */
export function ClaimsView({ ids, onConflicts }: { ids: readonly bigint[]; onConflicts?: (conflicts: HandleConflict[]) => void }) {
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

  if (claims.isLoading) return <p>Reading the registry…</p>;
  if (claims.error) return <Notice kind="error">{refusalFor(claims.error)}</Notice>;
  if (!groups.length) return <Notice kind="info">No claims found.</Notice>;
  return (
    <>
      {groups.map((g) => (
        <HandleGroup key={`${g.platform}:${g.handle}`} platform={g.platform} handle={g.handle} shown={g.shown} onConflict={report} />
      ))}
    </>
  );
}
