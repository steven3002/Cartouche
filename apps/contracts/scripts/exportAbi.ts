import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Writes both contracts' ABIs, and their testnet addresses once deployed, into the web app.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(root, "../web/src/chain/generated/contracts.ts");
const deployed = resolve(root, "ignition/deployments/chain-9800/deployed_addresses.json");

const addresses: Record<string, string> = existsSync(deployed) ? JSON.parse(readFileSync(deployed, "utf8")) : {};

function abiOf(source: string, name: string): unknown {
  const artifact = resolve(root, `artifacts/contracts/${source}/${name}.json`);
  if (!existsSync(artifact)) throw new Error(`Missing ${artifact}: run "pnpm build" first.`);
  return JSON.parse(readFileSync(artifact, "utf8")).abi;
}

function entry(exportName: string, source: string, name: string, futureId: string): string {
  const address = addresses[futureId];
  return [
    `export const ${exportName}Address: Address | null = ${address ? JSON.stringify(address) : "null"};`,
    `export const ${exportName}Abi = ${JSON.stringify(abiOf(source, name), null, 2)} as const;`,
  ].join("\n\n");
}

const header = [
  "// Written by apps/contracts/scripts/exportAbi.ts from the build artifacts and the Ignition deployment",
  "// on QoreChain testnet (chain 9800). Run `pnpm --filter contracts export:abi` instead of editing it.",
  'import type { Address } from "viem";',
].join("\n");

const body = [
  header,
  entry("cartoucheRegistry", "claims/CartoucheRegistry.sol", "CartoucheRegistry", "CartoucheModule#CartoucheRegistry"),
  entry("payRequests", "payments/PayRequests.sol", "PayRequests", "CartoucheModule#PayRequests"),
].join("\n\n");

mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, `${body}\n`);
console.log(`Wrote ${target}`);
console.log(`CartoucheRegistry: ${addresses["CartoucheModule#CartoucheRegistry"] ?? "not deployed"}`);
console.log(`PayRequests: ${addresses["CartoucheModule#PayRequests"] ?? "not deployed"}`);
