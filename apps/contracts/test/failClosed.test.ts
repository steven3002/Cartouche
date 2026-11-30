import { describe, it } from "node:test";

import { approvalText } from "bowline";
import { createPreVerifiedSigner, installPqcMocks } from "bowline/testing";
import { artifacts, network } from "hardhat";
import { keccak256, stringToHex } from "viem";

const CHAIN_ID = "qorechain-diana";
const KEY_STATUS = "0x0000000000000000000000000000000000000a02";
const VERIFY = "0x0000000000000000000000000000000000000a01";

// A precompile that governance has not activated answers with empty data instead of failing,
// so both contracts must treat empty data as a refusal.
describe("Inactive precompiles fail closed", async () => {
  it("refuses a claim when pqcKeyStatus has no code", async () => {
    const { viem, networkHelpers } = await network.create();
    const [, alice] = await viem.getWalletClients();
    const registry = await viem.deployContract("CartoucheRegistry");
    const expiry = BigInt(await networkHelpers.time.latest()) + 3_600n;
    await viem.assertions.revertWithCustomErrorWithArgs(
      registry.write.publishClaim([0, "alice", 1n, expiry, `0x${"00".repeat(4627)}`], { account: alice.account }),
      registry,
      "PrecompileInactive",
      [KEY_STATUS],
    );
  });

  it("refuses a claim when pqcVerify has no code", async () => {
    const { viem, provider, networkHelpers } = await network.create();
    await installPqcMocks({ provider, artifacts, installVerify: false });
    const [deployer, alice] = await viem.getWalletClients();
    const key = await createPreVerifiedSigner({ walletClient: deployer, signer: alice.account.address });
    const registry = await viem.deployContract("CartoucheRegistry");
    const expiry = BigInt(await networkHelpers.time.latest()) + 3_600n;
    const text = approvalText("cartouche-v1", "claim", [registry.address, "github", "alice", alice.account.address, 1n, expiry]);
    const sig = (await key.sign(CHAIN_ID, text, { registerInMock: false })).signatureHex;
    await viem.assertions.revertWithCustomErrorWithArgs(
      registry.write.publishClaim([0, "alice", 1n, expiry, sig], { account: alice.account }),
      registry,
      "PrecompileInactive",
      [VERIFY],
    );
  });

  it("refuses a pay request when pqcVerify has no code", async () => {
    const { viem, provider, networkHelpers } = await network.create();
    await installPqcMocks({ provider, artifacts, installVerify: false });
    const [deployer, alice] = await viem.getWalletClients();
    const key = await createPreVerifiedSigner({ walletClient: deployer, signer: alice.account.address });
    const requests = await viem.deployContract("PayRequests");
    const expiry = BigInt(await networkHelpers.time.latest()) + 3_600n;
    const text = approvalText("cartouche-v1", "pay", [
      requests.address,
      alice.account.address,
      1n,
      { kind: "bytes32", value: keccak256(stringToHex("")) },
      1n,
      expiry,
    ]);
    const sig = (await key.sign(CHAIN_ID, text, { registerInMock: false })).signatureHex;
    await viem.assertions.revertWithCustomErrorWithArgs(
      requests.write.createRequest([1n, "", expiry, 1n, sig], { account: alice.account }),
      requests,
      "PrecompileInactive",
      [VERIFY],
    );
  });
});
