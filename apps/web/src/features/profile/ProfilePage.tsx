import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { Notice } from "../../ui/Notice.js";
import { refusalFor } from "../../ui/refusals.js";
import { ClaimsView } from "../check/ClaimsView.js";
import { claimIdsFor } from "../check/registryReads.js";

/** The public page at /@handle: every claim made for that GitHub username or domain, checked now. */
export function ProfilePage({ handle }: { handle: string }) {
  const ids = useQuery({ queryKey: ["ids", handle], queryFn: () => claimIdsFor(handle) });
  return (
    <section className="legacy-page">
      <h1>@{handle}</h1>
      <p>
        Claims published for <strong>{handle}</strong> on QoreChain testnet. A claim shows “Quantum-safe verified” only when its
        ML-DSA-87 signature was checked on chain, it is neither revoked nor expired, the owner still has the same key, and its
        proof was found just now. Anyone can publish a claim naming any handle; only the one whose proof is live counts.
      </p>
      {ids.error && <Notice kind="error">{refusalFor(ids.error)}</Notice>}
      {ids.data && <ClaimsView ids={ids.data} />}
      <p>
        <Link to={`/check?q=${encodeURIComponent(handle)}`}>Check another address or handle</Link>
      </p>
    </section>
  );
}
