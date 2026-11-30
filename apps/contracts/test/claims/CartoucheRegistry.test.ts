import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { approvalText } from "bowline";
import { createPreVerifiedSigner, installPqcMocks } from "bowline/testing";
import { artifacts, network } from "hardhat";
import type { Address } from "viem";

const CHAIN_ID = "qorechain-diana";
const PLATFORMS = ["github", "domain"] as const;
const vectors = JSON.parse(readFileSync(new URL("../vectors/texts.json", import.meta.url), "utf8")) as {
  claims: { registry: Address; platform: 0 | 1; handle: string; owner: Address; nonce: string; expiry: string; text: string }[];
};

function claimTextFor(registry: Address, platform: 0 | 1, handle: string, owner: Address, nonce: bigint, expiry: bigint) {
  return approvalText("cartouche-v1", "claim", [registry, PLATFORMS[platform], handle, owner, nonce, expiry]);
}

function seed(byte: number) {
  return new Uint8Array(32).fill(byte);
}

describe("CartoucheRegistry", async () => {
  const { viem, provider, networkHelpers } = await network.create();
  await installPqcMocks({ provider, artifacts });
  const [deployer, alice, bob, stranger] = await viem.getWalletClients();
  const aliceKey = await createPreVerifiedSigner({ walletClient: deployer, signer: alice.account.address, seed: seed(1) });
  await createPreVerifiedSigner({ walletClient: deployer, signer: bob.account.address, seed: seed(2) });

  async function setup() {
    const registry = await viem.deployContract("CartoucheRegistry");
    const now = BigInt(await networkHelpers.time.latest());
    return { registry, expiry: now + 180n * 86_400n };
  }

  async function signedClaim(registry: Address, platform: 0 | 1, handle: string, nonce: bigint, expiry: bigint) {
    const text = claimTextFor(registry, platform, handle, alice.account.address, nonce, expiry);
    return (await aliceKey.sign(CHAIN_ID, text)).signatureHex;
  }

  it("builds the claim text exactly as the shared vectors", async () => {
    const { registry } = await setup();
    const runtime = await provider.request({ method: "eth_getCode", params: [registry.address, "latest"] });
    for (const v of vectors.claims) {
      await provider.request({ method: "hardhat_setCode", params: [v.registry, runtime] });
      const atVector = await viem.getContractAt("CartoucheRegistry", v.registry);
      const text = await atVector.read.claimText([v.platform, v.handle, v.owner, BigInt(v.nonce), BigInt(v.expiry)]);
      assert.equal(text, v.text);
    }
  });

  it("publishes a valid GitHub claim and stores the signer's key hash", async () => {
    const { registry, expiry } = await setup();
    const sig = await signedClaim(registry.address, 0, "alice", 7n, expiry);
    await viem.assertions.emitWithArgs(
      registry.write.publishClaim([0, "alice", 7n, expiry, sig], { account: alice.account }),
      registry,
      "ClaimPublished",
      [1n, alice.account.address, 0, "alice", expiry, aliceKey.keyHash],
    );
    const claim = await registry.read.getClaim([1n]);
    assert.equal(claim.owner.toLowerCase(), alice.account.address.toLowerCase());
    assert.equal(claim.handle, "alice");
    assert.equal(claim.nonce, 7n);
    assert.equal(claim.keyHash, aliceKey.keyHash);
    assert.equal(claim.revoked, false);
    assert.deepEqual(await registry.read.claimIdsOf([alice.account.address]), [1n]);
    assert.deepEqual(await registry.read.claimIdsOfHandle([0, "alice"]), [1n]);
    assert.equal((await registry.read.claimsOf([alice.account.address])).length, 1);
  });

  it("publishes a domain claim with a 100-byte handle", async () => {
    const { registry, expiry } = await setup();
    const handle = "a".repeat(96) + ".com";
    const sig = await signedClaim(registry.address, 1, handle, 1n, expiry);
    await registry.write.publishClaim([1, handle, 1n, expiry, sig], { account: alice.account });
    assert.deepEqual(await registry.read.claimIdsOfHandle([1, handle]), [1n]);
  });

  it("refuses a signature from another account's key", async () => {
    const { registry, expiry } = await setup();
    const text = claimTextFor(registry.address, 0, "alice", bob.account.address, 1n, expiry);
    const aliceSig = (await aliceKey.sign(CHAIN_ID, text)).signatureHex;
    await viem.assertions.revertWithCustomError(
      registry.write.publishClaim([0, "alice", 1n, expiry, aliceSig], { account: bob.account }),
      registry,
      "BadSignature",
    );
  });

  it("refuses an account without a registered key", async () => {
    const { registry, expiry } = await setup();
    const sig = await signedClaim(registry.address, 0, "alice", 1n, expiry);
    await viem.assertions.revertWithCustomError(
      registry.write.publishClaim([0, "alice", 1n, expiry, sig], { account: stranger.account }),
      registry,
      "KeyNotRegistered",
    );
  });

  it("refuses a signature made for another registry", async () => {
    const { registry, expiry } = await setup();
    const other = await viem.deployContract("CartoucheRegistry");
    const sig = await signedClaim(other.address, 0, "alice", 1n, expiry);
    await viem.assertions.revertWithCustomError(
      registry.write.publishClaim([0, "alice", 1n, expiry, sig], { account: alice.account }),
      registry,
      "BadSignature",
    );
  });

  it("refuses a replayed nonce", async () => {
    const { registry, expiry } = await setup();
    const sig = await signedClaim(registry.address, 0, "alice", 3n, expiry);
    await registry.write.publishClaim([0, "alice", 3n, expiry, sig], { account: alice.account });
    await viem.assertions.revertWithCustomError(
      registry.write.publishClaim([0, "alice", 3n, expiry, sig], { account: alice.account }),
      registry,
      "NonceUsed",
    );
  });

  it("refuses an expiry that is not in the future", async () => {
    const { registry } = await setup();
    const now = BigInt(await networkHelpers.time.latest());
    const sig = await signedClaim(registry.address, 0, "alice", 1n, now);
    await viem.assertions.revertWithCustomError(
      registry.write.publishClaim([0, "alice", 1n, now, sig], { account: alice.account }),
      registry,
      "Expired",
    );
  });

  it("refuses an empty handle, a handle over 100 bytes and an unknown platform", async () => {
    const { registry, expiry } = await setup();
    const sig = await signedClaim(registry.address, 0, "alice", 1n, expiry);
    await viem.assertions.revertWithCustomError(
      registry.write.publishClaim([0, "", 1n, expiry, sig], { account: alice.account }),
      registry,
      "EmptyHandle",
    );
    await viem.assertions.revertWithCustomErrorWithArgs(
      registry.write.publishClaim([0, "a".repeat(101), 1n, expiry, sig], { account: alice.account }),
      registry,
      "HandleTooLong",
      [101n],
    );
    await viem.assertions.revertWithCustomErrorWithArgs(
      registry.write.publishClaim([2, "alice", 1n, expiry, sig], { account: alice.account }),
      registry,
      "UnknownPlatform",
      [2],
    );
  });

  it("lets only the owner revoke, once, and drops revoked and expired claims from claimsOf", async () => {
    const { registry, expiry } = await setup();
    const now = BigInt(await networkHelpers.time.latest());
    const shortExpiry = now + 100n;
    await registry.write.publishClaim([0, "alice", 1n, expiry, await signedClaim(registry.address, 0, "alice", 1n, expiry)], {
      account: alice.account,
    });
    await registry.write.publishClaim(
      [1, "alice.dev", 2n, shortExpiry, await signedClaim(registry.address, 1, "alice.dev", 2n, shortExpiry)],
      { account: alice.account },
    );
    assert.equal((await registry.read.claimsOf([alice.account.address])).length, 2);

    await viem.assertions.revertWithCustomError(
      registry.write.revokeClaim([1n], { account: stranger.account }),
      registry,
      "NotClaimOwner",
    );
    await viem.assertions.emitWithArgs(registry.write.revokeClaim([1n], { account: alice.account }), registry, "ClaimRevoked", [1n]);
    await viem.assertions.revertWithCustomError(
      registry.write.revokeClaim([1n], { account: alice.account }),
      registry,
      "AlreadyRevoked",
    );
    assert.equal((await registry.read.getClaim([1n])).revoked, true);
    assert.deepEqual(
      (await registry.read.claimsOf([alice.account.address])).map((c) => c.id),
      [2n],
    );

    await networkHelpers.time.increaseTo(shortExpiry + 1n);
    assert.equal((await registry.read.claimsOf([alice.account.address])).length, 0);
    assert.deepEqual(await registry.read.claimIdsOf([alice.account.address]), [1n, 2n]);
  });

  it("refuses a key without proof of possession", async () => {
    const { registry, expiry } = await setup();
    const sig = await signedClaim(registry.address, 0, "alice", 9n, expiry);
    await aliceKey.setStatus({ possessionProven: false });
    try {
      await viem.assertions.revertWithCustomError(
        registry.write.publishClaim([0, "alice", 9n, expiry, sig], { account: alice.account }),
        registry,
        "PossessionNotProven",
      );
    } finally {
      await aliceKey.setStatus({ possessionProven: true });
    }
  });
});
