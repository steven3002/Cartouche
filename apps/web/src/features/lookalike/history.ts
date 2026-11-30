import { evmAddress } from "bowline";

/** Where the payer came to know an address. */
export type KnownSource = "paid" | "verified";

export interface KnownAddress {
  address: string;
  source: KnownSource;
  at: number;
}

export interface HistoryStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEY = "cartouche:known-addresses";
const MAX_ENTRIES = 500;

/** Lowercase `0x` + 40 hex, the form every comparison uses; accepts `0x…` or `qor1…`. */
export function normalizeAddress(address: string): string {
  return evmAddress(address).toLowerCase();
}

/** The addresses this browser has paid or seen verified, newest first. */
export function knownAddresses(store: HistoryStore): KnownAddress[] {
  try {
    const parsed = JSON.parse(store.getItem(KEY) ?? "[]") as KnownAddress[];
    return Array.isArray(parsed) ? parsed.filter((k) => typeof k.address === "string") : [];
  } catch {
    return [];
  }
}

export function rememberAddress(address: string, source: KnownSource, store: HistoryStore, now = Date.now()): void {
  const normalized = normalizeAddress(address);
  const rest = knownAddresses(store).filter((k) => !(k.address === normalized && k.source === source));
  store.setItem(KEY, JSON.stringify([{ address: normalized, source, at: now }, ...rest].slice(0, MAX_ENTRIES)));
}

/** Adds the owner of a claim the app has just shown as verified. */
export function rememberVerified(address: string, store: HistoryStore): void {
  rememberAddress(address, "verified", store);
}
