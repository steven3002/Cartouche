// @vitest-environment jsdom
import { HttpRequestError, TimeoutError } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ErrorBoundary } from "../src/app/ErrorBoundary.js";
import { MalformedPayLink, PayRequestError } from "../src/features/payment/PayRequestStates.js";
import { describeError, GENERIC_ERROR, isNetworkFailure } from "../src/ui/loadError.js";
import { OfflineBanner } from "../src/ui/OfflineBanner.js";
import { Refusal, REFUSALS } from "../src/ui/refusals.js";
import { CrashPanel } from "../src/ui/StatePanel.js";
import { act, render } from "./render.js";

const url = "https://rpc.example.invalid";
const NOT_ANSWERING = "The testnet isn't answering";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

function Boom(): never {
  throw new Error("secret stack detail 0xdeadbeef");
}

describe("the error boundary", () => {
  it("shows the crash page when a child throws, without the raw error, and logs it to the console", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { container } = render(
      <ErrorBoundary fallback={<CrashPanel />}>
        <Boom />
      </ErrorBoundary>,
    );
    expect(container.textContent).toContain("Something went wrong");
    expect(container.textContent).toContain("Reload");
    expect(container.textContent).toContain("Go to the home page");
    expect(container.textContent).not.toContain("secret stack detail");
    expect(log).toHaveBeenCalled();
  });

  it("draws the page again after a route change", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { container, rerender } = render(
      <ErrorBoundary resetKey="/a" fallback={<CrashPanel />}>
        <Boom />
      </ErrorBoundary>,
    );
    expect(container.textContent).toContain("Something went wrong");
    rerender(
      <ErrorBoundary resetKey="/b" fallback={<CrashPanel />}>
        <p>the next page</p>
      </ErrorBoundary>,
    );
    expect(container.textContent).toContain("the next page");
  });
});

describe("a pay request that can't be shown", () => {
  it("says it doesn't exist only when the contract answered so", () => {
    const { container } = render(<PayRequestError raw="999999" error={new Refusal(REFUSALS.requestMissing)} />);
    expect(container.textContent).toContain(REFUSALS.requestMissing);
    expect(container.textContent).toContain("#999999");
    expect(container.textContent).not.toContain(NOT_ANSWERING);
    expect(container.querySelector('input[type="text"], input:not([type])')).not.toBeNull();
  });

  it("says a malformed link isn't a pay link", () => {
    const { container } = render(<MalformedPayLink raw="abc" />);
    expect(container.textContent).toContain("That isn't a pay link.");
    expect(container.textContent).toContain("“abc”");
  });

  const failures: [string, unknown][] = [
    ["a rejected fetch", new TypeError("Failed to fetch")],
    ["a timeout", new TimeoutError({ body: {}, url })],
    ["a 504 from the node", new HttpRequestError({ status: 504, url })],
    ["a dropped connection wrapped by the contract read", Object.assign(new Error("ContractFunctionExecutionError"), { cause: new HttpRequestError({ url, cause: new TypeError("Failed to fetch") }) })],
  ];
  for (const [what, error] of failures) {
    it(`shows "isn't answering", not "not found" or "not paid", for ${what}`, async () => {
      const retry = vi.fn();
      const { container } = render(<PayRequestError raw="2" error={error} onRetry={retry} />);
      const text = container.textContent ?? "";
      expect(text).toContain(NOT_ANSWERING);
      expect(text).not.toContain(REFUSALS.requestMissing);
      expect(text).not.toMatch(/not found|not paid|unpaid/i);
      expect(text).not.toMatch(/HTTP request failed|Failed to fetch|504/);
      const button = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Try again"));
      await act(async () => button?.click());
      expect(retry).toHaveBeenCalledTimes(1);
    });
  }
});

describe("describeError", () => {
  it("tells a network failure from a refusal and from an unknown error", () => {
    expect(isNetworkFailure(new Error("QoreChain REST answered HTTP 503 for /cosmos/tx"))).toBe(true);
    expect(isNetworkFailure(new Refusal(REFUSALS.requestMissing))).toBe(false);
    expect(isNetworkFailure(Object.assign(new Error("reverted"), { errorName: "BadSignature" }))).toBe(false);
    expect(describeError(new Refusal(REFUSALS.githubLimit))).toEqual({ kind: "refusal", text: REFUSALS.githubLimit });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(describeError(new Error("weird internal detail"))).toEqual({ kind: "unknown", text: GENERIC_ERROR });
  });
});

describe("the offline banner", () => {
  function setOnline(value: boolean) {
    Object.defineProperty(window.navigator, "onLine", { configurable: true, get: () => value });
    act(() => {
      window.dispatchEvent(new Event(value ? "online" : "offline"));
    });
  }

  it("appears when the connection drops and goes away when it returns", () => {
    setOnline(true);
    const { container } = render(<OfflineBanner />);
    expect(container.textContent).toBe("");
    setOnline(false);
    expect(container.textContent).toContain("You're offline.");
    setOnline(true);
    expect(container.textContent).toBe("");
  });
});
