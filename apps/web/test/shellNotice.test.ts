import { describe, expect, it } from "vitest";

import { REFUSALS } from "../src/ui/refusals.js";
import { shellNotice } from "../src/ui/shellNotice.js";

const ok = { path: "/", qorexPresent: true, connected: true, wrongChain: false, deployed: true };

describe("shellNotice", () => {
  it("says nothing when all is well", () => {
    expect(shellNotice(ok)).toBeUndefined();
  });

  it("shows only the most important notice: wrong network first", () => {
    expect(shellNotice({ ...ok, path: "/claim", wrongChain: true, deployed: false, qorexPresent: false })).toEqual({ kind: "warn", text: REFUSALS.wrongNetwork });
  });

  it("puts contracts not deployed before QoreX missing", () => {
    expect(shellNotice({ ...ok, path: "/claim", deployed: false, qorexPresent: false })).toEqual({ kind: "warn", text: REFUSALS.notDeployed });
  });

  it("ignores the chain of a wallet that is not connected", () => {
    expect(shellNotice({ ...ok, connected: false, wrongChain: true })).toBeUndefined();
  });

  it("says QoreX is missing only on pages whose action needs it", () => {
    for (const path of ["/claim", "/request", "/request/"]) {
      expect(shellNotice({ ...ok, path, qorexPresent: false })).toEqual({ kind: "info", text: REFUSALS.qorexMissing });
    }
    for (const path of ["/", "/check", "/@steven3002", "/pay/1", "/demo"]) {
      expect(shellNotice({ ...ok, path, qorexPresent: false })).toBeUndefined();
    }
  });
});
