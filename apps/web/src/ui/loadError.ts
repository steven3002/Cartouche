import { refusalFor } from "./refusals.js";

/**
 * Error names that mean the far end did not answer: viem's HTTP transport throws HttpRequestError
 * for a 5xx answer or a dropped connection and TimeoutError after its 10 s timeout (viem 2.53.1,
 * utils/rpc/http.js); the node can also say it is overloaded. A JSON-RPC revert is none of these.
 */
const NETWORK_NAMES = new Set([
  "HttpRequestError",
  "TimeoutError",
  "WebSocketRequestError",
  "SocketClosedError",
  "LimitExceededRpcError",
  "ResourceUnavailableRpcError",
  "AbortError",
]);

/** fetch() rejects with a TypeError whose wording differs per browser when the connection fails. */
const FETCH_FAILED = /failed to fetch|networkerror|load failed|network request failed|fetch failed/i;
/** Our own REST helper's message for an answer that is not OK (`restGet` in chain/rest.ts). */
const REST_FAILED = /answered HTTP (5\d\d|429)/;

interface ErrorLike {
  name?: unknown;
  message?: unknown;
  cause?: unknown;
}

/** True when the error, or anything it wraps, says the network or the node did not answer. */
export function isNetworkFailure(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 8 && current && typeof current === "object"; depth++) {
    const e = current as ErrorLike;
    const name = typeof e.name === "string" ? e.name : "";
    const message = typeof e.message === "string" ? e.message : "";
    if (NETWORK_NAMES.has(name)) return true;
    if (name === "TypeError" && FETCH_FAILED.test(message)) return true;
    if (REST_FAILED.test(message)) return true;
    current = e.cause;
  }
  return false;
}

export type ErrorKind = "unavailable" | "refusal" | "unknown";

export const UNAVAILABLE_TITLE = "The testnet isn't answering";
export const GENERIC_ERROR = "Something went wrong. Try again.";

/**
 * What a failed read or action means for the visitor, in plain words. A refusal keeps its exact
 * wording from refusals.ts; an unexpected error never shows its raw text (it goes to the console).
 */
export function describeError(error: unknown): { kind: ErrorKind; text: string } {
  if (isNetworkFailure(error)) return { kind: "unavailable", text: "QoreChain testnet isn't answering right now." };
  const text = refusalFor(error);
  if (text.startsWith("Something went wrong")) {
    console.error("Cartouche: unexpected error", error);
    return { kind: "unknown", text: GENERIC_ERROR };
  }
  return { kind: "refusal", text };
}

/** For a failed wallet action, where a transaction may or may not have gone out. */
export function actionErrorText(error: unknown): string {
  const d = describeError(error);
  return d.kind === "unavailable"
    ? "QoreChain testnet isn't answering right now, so this couldn't finish. If QoreX showed a transaction, look it up in the explorer before you try again."
    : d.text;
}
