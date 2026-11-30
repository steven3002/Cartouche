import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { hasClaimRecord, lookupClaimRecords, txtRecords, type DohAnswer } from "../src/features/claim/dnsTxt.js";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")) as DohAnswer;
const DMARC = "v=DMARC1; p=quarantine; sp=reject; pct=100; rua=mailto:dmarc@github.com; ruf=mailto:dmarc@github.com; fo=1";
const OWNER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const VALUE = "cartouche-v1 0x70997970c51812dc3a010c7d01b50e0d17dc79c8 7";

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

describe("DNS-over-HTTPS answers", () => {
  it("reads the same record from Cloudflare (quoted) and Google (unquoted)", () => {
    expect(txtRecords(fixture("doh-cloudflare-dmarc.json"))).toEqual([DMARC]);
    expect(txtRecords(fixture("doh-google-dmarc.json"))).toEqual([DMARC]);
  });

  it("reads every record of a name with many", () => {
    const records = txtRecords(fixture("doh-cloudflare-many.json"));
    expect(records.length).toBeGreaterThan(3);
    expect(records.every((r) => !r.startsWith('"'))).toBe(true);
  });

  it("finds no record when the name has none", () => {
    expect(txtRecords(fixture("doh-cloudflare-none.json"))).toEqual([]);
    expect(txtRecords(fixture("doh-google-none.json"))).toEqual([]);
  });

  it("joins a record split into several strings", () => {
    expect(txtRecords({ Answer: [{ type: 16, data: '"cartouche-v1 0x7099" "7970c51812dc3a010c7d01b50e0d17dc79c8 7"' }] })).toEqual([VALUE]);
  });
});

describe("hasClaimRecord", () => {
  it("matches only the exact value for the owner and nonce", () => {
    expect(hasClaimRecord([DMARC, VALUE], OWNER, 7n)).toBe(true);
    expect(hasClaimRecord([VALUE], OWNER, 8n)).toBe(false);
    expect(hasClaimRecord([VALUE.replace("0x7099", "0x7098")], OWNER, 7n)).toBe(false);
    expect(hasClaimRecord([], OWNER, 7n)).toBe(false);
  });
});

describe("lookupClaimRecords", () => {
  it("asks for _cartouche.<domain> and falls back to Google when Cloudflare fails", async () => {
    const asked: string[] = [];
    const fetchImpl = (async (url: string) => {
      asked.push(url);
      if (url.startsWith("https://cloudflare-dns.com/")) throw new TypeError("network down");
      return json({ ...fixture("doh-google-dmarc.json"), Answer: [{ type: 16, data: VALUE }] });
    }) as typeof fetch;
    expect(await lookupClaimRecords("example.com", fetchImpl)).toEqual([VALUE]);
    expect(asked).toEqual([
      "https://cloudflare-dns.com/dns-query?name=_cartouche.example.com&type=TXT",
      "https://dns.google/resolve?name=_cartouche.example.com&type=TXT",
    ]);
  });

  it("says so in plain English when neither resolver answers", async () => {
    const fetchImpl = (async () => new Response("", { status: 503 })) as typeof fetch;
    await expect(lookupClaimRecords("example.com", fetchImpl)).rejects.toThrow("The DNS lookup service did not answer");
  });
});
