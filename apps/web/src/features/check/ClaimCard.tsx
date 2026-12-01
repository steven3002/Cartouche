import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAccount } from "wagmi";

import { explorerTxUrl } from "../../chain/rest.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { Notice } from "../../ui/Notice.js";
import { refusalFor } from "../../ui/refusals.js";
import { PLATFORM_NAMES } from "../claim/claimText.js";
import { revokeClaim } from "../claim/publishClaim.js";
import type { ClaimState, OnChainClaim, ProofResult } from "./claimState.js";

const COLORS = { verified: "#067647", conflict: "#b54708", other: "#b42318" } as const;

/** One claim with its current state; the person who owns it can also revoke it. */
export function ClaimCard(props: {
  claim: OnChainClaim;
  state?: ClaimState;
  proof?: ProofResult;
  error?: unknown;
  onRecheck: () => void;
}) {
  const { claim, state, proof, error, onRecheck } = props;
  const { address } = useAccount();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string; hash?: string }>();
  const colour = state?.verified ? COLORS.verified : state?.status === "conflict" ? COLORS.conflict : COLORS.other;
  const mark = state?.verified ? "✔ " : state?.status === "conflict" ? "⚠ " : "✖ ";

  const revoke = async () => {
    try {
      const hash = await revokeClaim(claim.id);
      setMessage({ kind: "ok", text: "Claim revoked.", hash });
      await queryClient.invalidateQueries();
    } catch (e) {
      setMessage({ kind: "error", text: refusalFor(e) });
    }
  };

  return (
    <article style={{ border: `2px solid ${state?.verified ? COLORS.verified : "#d0d5dd"}`, borderRadius: 6, padding: "1rem", margin: "1rem 0" }}>
      <h3 style={{ margin: 0 }}>
        {PLATFORM_NAMES[claim.platform] === "github" ? `GitHub @${claim.handle}` : `Domain ${claim.handle}`}{" "}
        <span style={{ color: colour }}>{state ? mark + state.message : "Checking…"}</span>
      </h3>
      {error ? <Notice kind="error">{refusalFor(error)}</Notice> : null}
      <p>
        Owner: <AddressFull address={claim.owner} />
      </p>
      <p style={{ color: "#475467", fontSize: "0.9rem" }}>
        Claim {claim.id.toString()} · published {new Date(Number(claim.publishedAt) * 1000).toUTCString()} · expires{" "}
        {new Date(Number(claim.expiry) * 1000).toUTCString()}
        {proof && <> · proof last checked {new Date(proof.checkedAt).toLocaleTimeString()}</>}
      </p>
      {(state?.status === "proof-failed" || state?.status === "checking" || proof) && (
        <button type="button" onClick={onRecheck}>
          Check again now
        </button>
      )}{" "}
      {address?.toLowerCase() === claim.owner.toLowerCase() && !claim.revoked && (
        <button type="button" onClick={revoke}>
          Revoke this claim
        </button>
      )}
      {message && (
        <Notice kind={message.kind}>
          {message.text}{" "}
          {message.hash && (
            <a href={explorerTxUrl(message.hash)} target="_blank" rel="noreferrer">
              View the transaction
            </a>
          )}
        </Notice>
      )}
    </article>
  );
}
