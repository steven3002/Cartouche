import { QorexError } from "bowline";

/** Every message a person can see when Cartouche refuses something, in plain English. */
export const REFUSALS = {
  qorexMissing: "Install QoreX and switch it to Testnet to use this app.",
  noPqKey: "Send one transaction from QoreX first to register your post-quantum key.",
  declined: "You declined the signature in QoreX.",
  gistOwner: (owner: string, handle: string) => `That gist belongs to @${owner}, not @${handle}.`,
  claimTextMissing: "The gist doesn't contain your claim text. Paste it exactly as shown.",
  gistNotFound: "That gist was not found. Check the link and make sure the gist is public.",
  gistLink: "Paste the link of your gist, for example https://gist.github.com/you/0123abcd.",
  githubLimit: "GitHub allows 60 checks an hour from your connection, and that limit was reached. Try again later.",
  dnsMissing: "No matching TXT record found yet. DNS changes can take a few minutes.",
  dnsUnavailable: "The DNS lookup service did not answer. Try again in a minute.",
  gistProofGone: (handle: string) => `No public gist from @${handle} contains this claim's text now.`,
  dnsProofGone: (domain: string) => `The TXT record at _cartouche.${domain} no longer matches this claim.`,
  handleConflict: (label: string) =>
    `${label} proves more than one address, so the account may be shared or compromised. No address is shown as its verified owner. Confirm with the person which address is theirs before you pay.`,
  checkedNothing: "This request's payments could not all be checked. Look at the payee's transfers in the explorer before you pay.",
  paymentUnknown: "We could not check whether this request is already paid. Look at the payee's transfers in the explorer before you pay.",
  keyChanged: "This claim was signed with an older key. Ask the owner to sign it again.",
  claimExpired: "This claim has expired.",
  claimRevoked: "The owner revoked this claim.",
  requestExpired: "This pay request has expired.",
  requestMissing: "This pay request does not exist.",
  lookalike: "This address looks like one you know but is different. Check every character.",
  badHandle: "Use letters, digits, dots and hyphens only, up to 100 characters.",
  wrongNetwork: "Switch QoreX to QoreChain Testnet (chain 9800) to continue.",
  notDeployed: "The Cartouche contracts are not deployed on this network yet.",
  badSignature: "The signature does not match this account's post-quantum key.",
  possession: "Your post-quantum key has no proof of possession yet. Send one transaction from QoreX to add it.",
  precompileInactive: "QoreChain's post-quantum checks are not available on this network. Switch QoreX to Testnet.",
  nonceUsed: "This signature was already used. Start again to sign a fresh one.",
  pastExpiry: "The expiry has already passed. Start again.",
  zeroAmount: "Enter an amount above zero.",
  noteTooLong: "Keep the note to 140 bytes or fewer.",
  notOwner: "Only the account that published this claim can revoke it.",
  alreadyRevoked: "This claim is already revoked.",
} as const;

const CONTRACT_ERRORS: Record<string, string> = {
  KeyNotRegistered: REFUSALS.noPqKey,
  PossessionNotProven: REFUSALS.possession,
  BadSignature: REFUSALS.badSignature,
  BadSignatureLength: REFUSALS.badSignature,
  PrecompileInactive: REFUSALS.precompileInactive,
  PrecompileCallFailed: REFUSALS.precompileInactive,
  UnsupportedAlgorithm: REFUSALS.badSignature,
  NonceUsed: REFUSALS.nonceUsed,
  Expired: REFUSALS.pastExpiry,
  EmptyHandle: REFUSALS.badHandle,
  HandleTooLong: REFUSALS.badHandle,
  UnknownPlatform: REFUSALS.badHandle,
  ZeroAmount: REFUSALS.zeroAmount,
  NoteTooLong: REFUSALS.noteTooLong,
  NotClaimOwner: REFUSALS.notOwner,
  AlreadyRevoked: REFUSALS.alreadyRevoked,
};

/** An error whose message is already meant for the person using the app. */
export class Refusal extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Refusal";
  }
}

interface ErrorLike {
  name?: unknown;
  code?: unknown;
  errorName?: unknown;
  data?: { errorName?: unknown };
  cause?: unknown;
  shortMessage?: unknown;
  message?: unknown;
}

/** Turns a contract revert, a wallet error or a proof-check error into a plain-English message. */
export function refusalFor(error: unknown): string {
  if (error instanceof Refusal || error instanceof QorexError) return error.message;
  let current: unknown = error;
  for (let depth = 0; depth < 8 && current && typeof current === "object"; depth++) {
    const e = current as ErrorLike;
    const errorName = typeof e.errorName === "string" ? e.errorName : e.data?.errorName;
    if (typeof errorName === "string" && CONTRACT_ERRORS[errorName]) return CONTRACT_ERRORS[errorName];
    if (e.code === 4001 || e.name === "UserRejectedRequestError") return REFUSALS.declined;
    current = e.cause;
  }
  const e = error as ErrorLike | undefined;
  const text = typeof e?.shortMessage === "string" ? e.shortMessage : typeof e?.message === "string" ? e.message : "";
  return text ? `Something went wrong: ${text}` : "Something went wrong. Try again.";
}
