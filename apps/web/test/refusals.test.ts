import { QorexError, mapQorexError } from "bowline";
import { BaseError, ContractFunctionRevertedError, decodeErrorResult, encodeErrorResult, type Abi } from "viem";
import { describe, expect, it } from "vitest";

import { cartoucheRegistryAbi, payRequestsAbi } from "../src/chain/generated/contracts.js";
import { Refusal, REFUSALS, refusalFor } from "../src/ui/refusals.js";

function revert(abi: Abi, errorName: string, args: unknown[] = []): BaseError {
  const data = encodeErrorResult({ abi, errorName, args } as never);
  expect(decodeErrorResult({ abi, data }).errorName).toBe(errorName);
  return new BaseError("call failed", { cause: new ContractFunctionRevertedError({ abi, data, functionName: "publishClaim" }) });
}

describe("refusalFor", () => {
  it.each([
    ["KeyNotRegistered", [], REFUSALS.noPqKey],
    ["PossessionNotProven", [], REFUSALS.possession],
    ["BadSignature", [], REFUSALS.badSignature],
    ["PrecompileInactive", ["0x0000000000000000000000000000000000000a02"], REFUSALS.precompileInactive],
    ["NonceUsed", [], REFUSALS.nonceUsed],
    ["Expired", [], REFUSALS.pastExpiry],
    ["HandleTooLong", [101n], REFUSALS.badHandle],
    ["NotClaimOwner", [], REFUSALS.notOwner],
    ["AlreadyRevoked", [], REFUSALS.alreadyRevoked],
  ])("maps the registry's %s revert", (name, args, message) => {
    expect(refusalFor(revert(cartoucheRegistryAbi as Abi, name, args))).toBe(message);
  });

  it.each([
    ["ZeroAmount", [], REFUSALS.zeroAmount],
    ["NoteTooLong", [141n], REFUSALS.noteTooLong],
  ])("maps the pay-request contract's %s revert", (name, args, message) => {
    expect(refusalFor(revert(payRequestsAbi as Abi, name, args))).toBe(message);
  });

  it("uses the flow's wording for QoreX refusals", () => {
    expect(refusalFor(mapQorexError({ code: 4001, message: "User rejected" }))).toBe("You declined the signature in QoreX.");
    expect(refusalFor(mapQorexError({ code: 4100, reason: "pqc-key-missing" }))).toBe(
      "Send one transaction from QoreX first to register your post-quantum key.",
    );
    expect(refusalFor({ name: "UserRejectedRequestError", code: 4001 })).toBe(REFUSALS.declined);
    expect(refusalFor(new QorexError("QoreX is not installed or does not support signArbitrary."))).toContain("QoreX");
  });

  it("passes plain-English refusals through and labels anything else", () => {
    expect(refusalFor(new Refusal(REFUSALS.dnsMissing))).toBe("No matching TXT record found yet. DNS changes can take a few minutes.");
    expect(refusalFor(new Error("socket hang up"))).toBe("Something went wrong: socket hang up");
  });

  it("keeps the flow's messages word for word", () => {
    expect(REFUSALS.qorexMissing).toBe("Install QoreX and switch it to Testnet to use this app.");
    expect(REFUSALS.gistOwner("x", "y")).toBe("That gist belongs to @x, not @y.");
    expect(REFUSALS.claimTextMissing).toBe("The gist doesn't contain your claim text. Paste it exactly as shown.");
    expect(REFUSALS.keyChanged).toBe("This claim was signed with an older key. Ask the owner to sign it again.");
    expect(REFUSALS.claimExpired).toBe("This claim has expired.");
    expect(REFUSALS.claimRevoked).toBe("The owner revoked this claim.");
    expect(REFUSALS.requestExpired).toBe("This pay request has expired.");
    expect(REFUSALS.handleConflict("@alice")).toContain("@alice proves more than one address");
    expect(REFUSALS.lookalike).toBe("This address looks like one you know but is different. Check every character.");
  });
});
