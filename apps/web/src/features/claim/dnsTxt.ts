import type { Address } from "viem";

import { Refusal, REFUSALS } from "../../ui/refusals.js";
import { dnsRecordName, dnsRecordValue } from "./claimText.js";

/** The fields of a DNS-over-HTTPS JSON answer that the proof check reads. */
export interface DohAnswer {
  Status?: number;
  Answer?: { type?: number; data?: string }[];
}

const TXT = 16;
const RESOLVERS = [
  (name: string) => `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=TXT`,
  (name: string) => `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=TXT`,
];

/**
 * Returns each TXT record's text. Cloudflare quotes every string of a record (`"a" "b"`) and Google
 * does not, so quoted strings are unquoted and joined so a value split across strings still matches.
 */
export function txtRecords(answer: DohAnswer): string[] {
  return (answer.Answer ?? [])
    .filter((a) => a.type === TXT && typeof a.data === "string")
    .map((a) => {
      const data = (a.data as string).trim();
      if (!data.startsWith('"')) return data;
      const parts = data.match(/"((?:[^"\\]|\\.)*)"/g) ?? [];
      return parts.map((p) => p.slice(1, -1).replace(/\\(.)/g, "$1")).join("");
    });
}

/** True when one of the records is exactly the value the claim's owner and nonce call for. */
export function hasClaimRecord(records: string[], owner: Address, nonce: bigint): boolean {
  const expected = dnsRecordValue(owner, nonce);
  return records.some((r) => r.trim() === expected);
}

/** Looks up `_cartouche.<domain>` through Cloudflare, then Google if Cloudflare does not answer. */
export async function lookupClaimRecords(domain: string, fetchImpl: typeof fetch = fetch): Promise<string[]> {
  const name = dnsRecordName(domain);
  for (const url of RESOLVERS) {
    try {
      const res = await fetchImpl(url(name), { headers: { accept: "application/dns-json" } });
      if (res.ok) return txtRecords((await res.json()) as DohAnswer);
    } catch {
      // Try the next resolver.
    }
  }
  throw new Refusal(REFUSALS.dnsUnavailable);
}
