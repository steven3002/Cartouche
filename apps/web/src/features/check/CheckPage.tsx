import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { CartoucheSkeleton } from "../../ui/CartoucheCard.js";
import { LoadError } from "../../ui/StatePanel.js";
import { ui } from "../../ui/styles.js";
import { ClaimsView } from "./ClaimsView.js";
import { LookupForm } from "./LookupForm.js";
import { claimIdsFor } from "./registryReads.js";

export function CheckPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const ids = useQuery({ queryKey: ["ids", query], queryFn: () => claimIdsFor(query), enabled: query.length > 0 });

  return (
    <section className={ui.page} aria-labelledby="check-title">
      <h1 id="check-title" className={ui.h1}>
        Check an address or a name
      </h1>
      <p className="mt-3 text-[17px] leading-7 text-ink/85">
        Every claim is read from the chain, and its proof is checked again now. Only a claim that passes all five checks is enclosed in a cartouche.
      </p>
      <div className="mt-6">
        <LookupForm initial={query} onSubmit={(q) => setParams(q ? { q } : {})} />
      </div>

      {query && (
        <div className="mt-8" aria-live="polite">
          <p className="text-sm font-semibold text-muted">
            Results for <span className="mono text-ink">“{query}”</span>
            {ids.data && !ids.error && ` · ${ids.data.length} ${ids.data.length === 1 ? "claim" : "claims"}`}
          </p>
          {ids.isLoading && <CartoucheSkeleton />}
          {/* An error replaces any earlier result, so old results are never shown as current. */}
          {ids.error ? <LoadError error={ids.error} what="these results" onRetry={() => ids.refetch()} compact /> : ids.data && <ClaimsView ids={ids.data} />}
        </div>
      )}

      <p className="mt-10 flex flex-wrap items-center gap-2 text-[15px] text-muted">
        Want your own?
        <Link to="/claim" className={ui.quiet}>
          Claim your name
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </p>
    </section>
  );
}
