import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { approvalText } from "bowline";
import { createPreVerifiedSigner, installPqcMocks } from "bowline/testing";
import { artifacts, network } from "hardhat";
import { keccak256, stringToHex, type Address, type Hex } from "viem";

const CHAIN_ID = "qorechain-diana";
const vectors = JSON.parse(readFileSync(new URL("../vectors/texts.json", import.meta.url), "utf8")) as {
  pays: {
    payrequests: Address;
    payee: Address;
    amountUqor: string;
    note: string;
    noteHash: Hex;
    nonce: string;
    expiry: string;
    text: string;
  }[];
};

function requestTextFor(contract: Address, payee: Address, amountUqor: bigint, note: string, nonce: bigint, expiry: bigint) {
  return approvalText("cartouche-v1", "pay", [
    contract,
    payee,
    amountUqor,
    { kind: "bytes32", value: keccak256(stringToHex(note)) },
    nonce,
    expiry,
  ]);
}

describe("PayRequests", async () => {
  const { viem, provider, networkHelpers } = await network.create();
  await installPqcMocks({ provider, artifacts });
  const [deployer, alice, bob] = await viem.getWalletClients();
  const aliceKey = await createPreVerifiedSigner({
    walletClient: deployer,
    signer: alice.account.address,
    seed: new Uint8Array(32).fill(11),
  });
  await createPreVerifiedSigner({ walletClient: deployer, signer: bob.account.address, seed: new Uint8Array(32).fill(12) });

  async function setup() {
    const requests = await viem.deployContract("PayRequests");
    const now = BigInt(await networkHelpers.time.latest());
    return { requests, expiry: now + 7n * 86_400n };
  }

  async function aliceSigns(contract: Address, amountUqor: bigint, note: string, nonce: bigint, expiry: bigint) {
    const text = requestTextFor(contract, alice.account.address, amountUqor, note, nonce, expiry);
    return (await aliceKey.sign(CHAIN_ID, text)).signatureHex;
  }

  it("builds the request text exactly as the shared vectors", async () => {
    const { requests } = await setup();
    const runtime = await provider.request({ method: "eth_getCode", params: [requests.address, "latest"] });
    for (const v of vectors.pays) {
      assert.equal(keccak256(stringToHex(v.note)), v.noteHash);
      await provider.request({ method: "hardhat_setCode", params: [v.payrequests, runtime] });
      const atVector = await viem.getContractAt("PayRequests", v.payrequests);
      const text = await atVector.read.requestText([v.payee, BigInt(v.amountUqor), v.noteHash, BigInt(v.nonce), BigInt(v.expiry)]);
      assert.equal(text, v.text);
    }
  });

  it("stores a signed request with the note whose hash was signed", async () => {
    const { requests, expiry } = await setup();
    const note = "Logo design, invoice 42";
    const sig = await aliceSigns(requests.address, 25_000_000n, note, 1n, expiry);
    await viem.assertions.emitWithArgs(
      requests.write.createRequest([25_000_000n, note, expiry, 1n, sig], { account: alice.account }),
      requests,
      "RequestCreated",
      [1n, alice.account.address, 25_000_000n, note, expiry],
    );
    const stored = await requests.read.requestOf([1n]);
    assert.equal(stored.payee.toLowerCase(), alice.account.address.toLowerCase());
    assert.equal(stored.amountUqor, 25_000_000n);
    assert.equal(stored.note, note);
    assert.equal(stored.noteHash, keccak256(stringToHex(stored.note)));
    assert.equal(stored.keyHash, aliceKey.keyHash);
    assert.deepEqual(await requests.read.requestIdsOf([alice.account.address]), [1n]);
  });

  it("refuses a note that differs from the one signed", async () => {
    const { requests, expiry } = await setup();
    const sig = await aliceSigns(requests.address, 5n, "for the red one", 1n, expiry);
    await viem.assertions.revertWithCustomError(
      requests.write.createRequest([5n, "for the blue one", expiry, 1n, sig], { account: alice.account }),
      requests,
      "BadSignature",
    );
  });

  it("refuses a request signed by another account", async () => {
    const { requests, expiry } = await setup();
    const text = requestTextFor(requests.address, bob.account.address, 5n, "", 1n, expiry);
    const aliceSig = (await aliceKey.sign(CHAIN_ID, text)).signatureHex;
    await viem.assertions.revertWithCustomError(
      requests.write.createRequest([5n, "", expiry, 1n, aliceSig], { account: bob.account }),
      requests,
      "BadSignature",
    );
  });

  it("refuses a zero amount", async () => {
    const { requests, expiry } = await setup();
    const sig = await aliceSigns(requests.address, 0n, "", 1n, expiry);
    await viem.assertions.revertWithCustomError(
      requests.write.createRequest([0n, "", expiry, 1n, sig], { account: alice.account }),
      requests,
      "ZeroAmount",
    );
  });

  it("accepts a 140-byte note and refuses 141 bytes", async () => {
    const { requests, expiry } = await setup();
    const note = "é".repeat(70);
    await requests.write.createRequest([1n, note, expiry, 1n, await aliceSigns(requests.address, 1n, note, 1n, expiry)], {
      account: alice.account,
    });
    const long = note + "x";
    await viem.assertions.revertWithCustomErrorWithArgs(
      requests.write.createRequest([1n, long, expiry, 2n, await aliceSigns(requests.address, 1n, long, 2n, expiry)], {
        account: alice.account,
      }),
      requests,
      "NoteTooLong",
      [141n],
    );
  });

  it("refuses an expiry that is not in the future", async () => {
    const { requests } = await setup();
    const now = BigInt(await networkHelpers.time.latest());
    const sig = await aliceSigns(requests.address, 1n, "", 1n, now);
    await viem.assertions.revertWithCustomError(
      requests.write.createRequest([1n, "", now, 1n, sig], { account: alice.account }),
      requests,
      "Expired",
    );
  });

  it("refuses a replayed nonce", async () => {
    const { requests, expiry } = await setup();
    const sig = await aliceSigns(requests.address, 1n, "", 4n, expiry);
    await requests.write.createRequest([1n, "", expiry, 4n, sig], { account: alice.account });
    await viem.assertions.revertWithCustomError(
      requests.write.createRequest([1n, "", expiry, 4n, sig], { account: alice.account }),
      requests,
      "NonceUsed",
    );
  });

  it("returns an empty request for an unknown id", async () => {
    const { requests } = await setup();
    const unknown = await requests.read.requestOf([99n]);
    assert.equal(unknown.payee, "0x0000000000000000000000000000000000000000");
    assert.equal(await requests.read.requestCount(), 0n);
  });
});
