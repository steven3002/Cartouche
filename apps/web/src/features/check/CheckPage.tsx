import { useQuery, useQueryClient } from "@tanstack/react-query";
import { evmAddress, keyStatus } from "bowline";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { Address } from "viem";
import { useAccount } from "wagmi";
import { getPublicClient, readContract } from "wagmi/actions";

import { cartoucheRegistryAbi, cartoucheRegistryAddress } from "../../chain/generated/contracts.js";
import { EVM_CHAIN_ID, explorerTxUrl } from "../../chain/rest.js";
import { AddressFull } from "../../ui/AddressFull.js";
import { Notice } from "../../ui/Notice.js";
import { Refusal, REFUSALS, refusalFor } from "../../ui/refusals.js";
import { config } from "../../wagmi.js";
import { PLATFORM_NAMES, normalizeHandle } from "../claim/claimText.js";
import { revokeClaim } from "../claim/publishClaim.js";
import { rememberVerified } from "../lookalike/history.js";
import { checkProof, claimState, keyHashOf, type OnChainClaim } from "./claimState.js";
import { proofWithCache } from "./proofCache.js";

async function readRegistry<T>(functionName: string, args: readonly unknown[]): Promise<T> {
  if (!cartoucheRegistryAddress) throw new Refusal(REFUSALS.notDeployed);
  const params = { chainId: EVM_CHAIN_ID, address: cartoucheRegistryAddress, abi: cartoucheRegistryAbi, functionName, args };
  return (await readContract(config, params as never)) as T;
}

/** Claim ids for an address (`0x…` or `qor1…`), a handle, `@handle` or a profile link. */
export async function claimIdsFor(query: string): Promise<bigint[]> {
  const q = query.trim();
  if (/^(0x[0-9a-fA-F]{40}|qor1[0-9a-z]{38,})$/.test(q)) return readRegistry<bigint[]>("claimIdsOf", [evmAddress(q)]);
  const handle = normalizeHandle(q.replace(/\/+$/, "").split("/").pop() ?? "");
  const ids = await Promise.all([0, 1].map((p) => readRegistry<bigint[]>("claimIdsOfHandle", [p, handle])));
  return ids.flat();
}

async function currentKeyHash(owner: Address) {
  const status = await keyStatus(getPublicClient(config, { chainId: EVM_CHAIN_ID }), owner);
  return status.registered ? keyHashOf(status.pubkey) : null;
}

function ClaimCard({ claim }: { claim: OnChainClaim }) {
  const registry = cartoucheRegistryAddress as Address;
  const { address } = useAccount();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string; hash?: string }>();
  const now = BigInt(Math.floor(Date.now() / 1000));
  const key = useQuery({ queryKey: ["key", claim.owner], queryFn: () => currentKeyHash(claim.owner) });
  const before = key.data === undefined ? undefined : claimState(claim, now, key.data);
  const needsProof = before?.status === "checking";
  const proof = useQuery({
    queryKey: ["proof", registry, claim.id.toString()],
    queryFn: () => proofWithCache(localStorage, registry, claim, () => checkProof(claim, registry)),
    enabled: needsProof,
  });
  const state = key.data === undefined ? undefined : claimState(claim, now, key.data, proof.data);
  useEffect(() => {
    if (state?.verified) rememberVerified(claim.owner, localStorage);
  }, [state?.verified, claim.owner]);

  const recheck = async () => {
    localStorage.removeItem(`cartouche:proof:${registry.toLowerCase()}:${claim.id}`);
    await proof.refetch();
  };
  const revoke = async () => {
    try {
      const hash = await revokeClaim(claim.id);
      setMessage({ kind: "ok", text: "Claim revoked.", hash });
      await queryClient.invalidateQueries();
    } catch (e) {
      setMessage({ kind: "error", text: refusalFor(e) });
    }
  };
  const verified = state?.verified === true;

  return (
    <article style={{ border: `2px solid ${verified ? "#067647" : "#d0d5dd"}`, borderRadius: 6, padding: "1rem", margin: "1rem 0" }}>
      <h3 style={{ margin: 0 }}>
        {PLATFORM_NAMES[claim.platform] === "github" ? `GitHub @${claim.handle}` : `Domain ${claim.handle}`}{" "}
        <span style={{ color: verified ? "#067647" : "#b42318" }}>{state ? (verified ? "✔ " : "✖ ") + state.message : "Checking…"}</span>
      </h3>
      {(key.error || proof.error) && <Notice kind="error">{refusalFor(key.error ?? proof.error)}</Notice>}
      <p>
        Owner: <AddressFull address={claim.owner} />
      </p>
      <p style={{ color: "#475467", fontSize: "0.9rem" }}>
        Claim {claim.id.toString()} · published {new Date(Number(claim.publishedAt) * 1000).toUTCString()} · expires{" "}
        {new Date(Number(claim.expiry) * 1000).toUTCString()}
        {proof.data && <> · proof last checked {new Date(proof.data.checkedAt).toLocaleTimeString()}</>}
      </p>
      {needsProof && (
        <button type="button" onClick={recheck} disabled={proof.isFetching}>
          {proof.isFetching ? "Checking…" : "Check again now"}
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

/** Loads the claims with these ids and shows each one's current state. */
export function ClaimsView({ ids }: { ids: readonly bigint[] }) {
  const claims = useQuery({
    queryKey: ["claims", ids.map(String).join(",")],
    queryFn: () => Promise.all(ids.map((id) => readRegistry<OnChainClaim>("getClaim", [id]))),
  });
  if (claims.isLoading) return <p>Reading the registry…</p>;
  if (claims.error) return <Notice kind="error">{refusalFor(claims.error)}</Notice>;
  if (!claims.data?.length) return <Notice kind="info">No claims found.</Notice>;
  return (
    <>
      {[...claims.data].reverse().map((c) => (
        <ClaimCard key={c.id.toString()} claim={c} />
      ))}
    </>
  );
}

export function CheckPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const [input, setInput] = useState(query);
  const ids = useQuery({ queryKey: ["ids", query], queryFn: () => claimIdsFor(query), enabled: query.length > 0 });

  return (
    <section>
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
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="0x…, qor1…, alice or example.com" size={50} />{" "}
        <button type="submit">Check</button>
      </form>
      {ids.isLoading && <p>Reading the registry…</p>}
      {ids.error && <Notice kind="error">{refusalFor(ids.error)}</Notice>}
      {ids.data && <ClaimsView ids={ids.data} />}
    </section>
  );
}
