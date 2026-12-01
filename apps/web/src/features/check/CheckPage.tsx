import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Notice } from "../../ui/Notice.js";
import { refusalFor } from "../../ui/refusals.js";
import { ClaimsView } from "./ClaimsView.js";
import { claimIdsFor } from "./registryReads.js";

export function CheckPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const [input, setInput] = useState(query);
  const ids = useQuery({ queryKey: ["ids", query], queryFn: () => claimIdsFor(query), enabled: query.length > 0 });

  return (
    <section className="legacy-page">
      <h1>Check who owns an address</h1>
      <p>
        Paste a QoreChain address (0x… or qor1…), a GitHub username, a domain or a profile link. Each claim is read from the
        registry contract and its proof is checked again now. Want your own? <Link to="/claim">Claim an identity</Link>.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setParams(input.trim() ? { q: input.trim() } : {});
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="0x…, qor1…, alice or example.com" style={{ width: "100%", maxWidth: "32rem", boxSizing: "border-box" }} />{" "}
        <button type="submit">Check</button>
      </form>
      {ids.isLoading && <p>Reading the registry…</p>}
      {ids.error && <Notice kind="error">{refusalFor(ids.error)}</Notice>}
      {ids.data && <ClaimsView ids={ids.data} />}
    </section>
  );
}
