import { REFUSALS } from "./refusals.js";

/** Pages where an action needs QoreX, so a missing wallet is worth saying. */
const WALLET_PAGES = [/^\/claim\/?$/, /^\/request\/?$/];

/**
 * The one notice the page frame shows, most important first: wrong network, then contracts not
 * deployed, then QoreX missing (only on pages whose main action needs a wallet). Undefined when
 * there is nothing to say.
 */
export function shellNotice(input: {
  path: string;
  qorexPresent: boolean;
  connected: boolean;
  wrongChain: boolean;
  deployed: boolean;
}): { kind: "warn" | "info"; text: string } | undefined {
  if (input.connected && input.wrongChain) return { kind: "warn", text: REFUSALS.wrongNetwork };
  if (!input.deployed) return { kind: "warn", text: REFUSALS.notDeployed };
  if (!input.qorexPresent && WALLET_PAGES.some((re) => re.test(input.path))) return { kind: "info", text: REFUSALS.qorexMissing };
  return undefined;
}
