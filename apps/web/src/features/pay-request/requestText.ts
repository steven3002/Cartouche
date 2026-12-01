import { approvalText } from "bowline";
import { keccak256, stringToHex, type Address, type Hex } from "viem";

import { Refusal, REFUSALS } from "../../ui/refusals.js";
import { APP_VERSION } from "../claim/claimText.js";

export const MAX_NOTE_BYTES = 140;
export const UQOR_PER_QOR = 1_000_000n;

export interface RequestFields {
  payrequests: Address;
  payee: Address;
  amountUqor: bigint;
  note: string;
  nonce: bigint;
  expiry: bigint;
}

export function noteHash(note: string): Hex {
  return keccak256(stringToHex(note));
}

export function noteBytes(note: string): number {
  return new TextEncoder().encode(note).length;
}

/** The text the payee signs, byte for byte what `PayRequests.requestText` builds. */
export function requestText(f: RequestFields): string {
  return approvalText(APP_VERSION, "pay", [
    f.payrequests,
    f.payee,
    f.amountUqor,
    { kind: "bytes32", value: noteHash(f.note) },
    f.nonce,
    f.expiry,
  ]);
}

/** Converts a QOR amount such as "25" or "0.5" to uqor; at most 6 decimals. */
export function parseQor(input: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec(input.trim());
  if (!match) throw new Refusal("Enter the amount in QOR, for example 25 or 0.5 (at most 6 decimals).");
  const amount = BigInt(match[1]) * UQOR_PER_QOR + BigInt((match[2] ?? "").padEnd(6, "0") || "0");
  if (amount === 0n) throw new Refusal(REFUSALS.zeroAmount);
  return amount;
}

/** Formats uqor as QOR without rounding, for example 25500000n as "25.5 QOR". */
export function formatQor(uqor: bigint): string {
  const whole = uqor / UQOR_PER_QOR;
  const fraction = (uqor % UQOR_PER_QOR).toString().padStart(6, "0").replace(/0+$/, "");
  return `${whole}${fraction ? `.${fraction}` : ""} QOR`;
}

/**
 * The memo that ties a native payment to one request of one PayRequests contract. Naming the contract
 * keeps a payment for request 7 of an older deployment from counting for request 7 of a newer one.
 */
export function paymentMemo(contract: Address, id: bigint): string {
  return `cartouche:pay:${contract.toLowerCase()}:${id}`;
}
