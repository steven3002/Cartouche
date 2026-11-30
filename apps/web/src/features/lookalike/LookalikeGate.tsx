import { useState, type ReactNode } from "react";

import { AddressFull } from "../../ui/AddressFull.js";
import { Notice } from "../../ui/Notice.js";
import { REFUSALS } from "../../ui/refusals.js";
import { differingIndexes, findLookalikes } from "./match.js";

/**
 * Shows `children` (the pay button) only when `address` imitates none of the `known` addresses,
 * or after the payer has compared both addresses in full and ticked the confirmation.
 */
export function LookalikeGate({ address, known, children }: { address: string; known: readonly string[]; children: ReactNode }) {
  const [confirmed, setConfirmed] = useState(false);
  const matches = findLookalikes(address, known);
  if (matches.length === 0) return <>{children}</>;
  return (
    <div>
      <Notice kind="error">
        <strong>{REFUSALS.lookalike}</strong>
      </Notice>
      <p>You are about to pay:</p>
      <p>
        <AddressFull address={address} marks={differingIndexes(address, matches[0])} />
      </p>
      {matches.map((m) => (
        <div key={m}>
          <p>It shares its first 3 and last 4 characters with an address you know:</p>
          <p>
            <AddressFull address={m} marks={differingIndexes(address, m)} />
          </p>
        </div>
      ))}
      <label style={{ display: "block", margin: "0.75rem 0" }}>
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I have checked the full address,
        character by character, and I want to pay it.
      </label>
      {confirmed && children}
    </div>
  );
}
