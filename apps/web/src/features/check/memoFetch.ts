import { PROOF_TTL_MS } from "./proofCache.js";

/**
 * Wraps `fetch` so the same GET URL is requested once per 10 minutes. Several claims for one handle
 * then share one GitHub gist listing and one read of each gist file, so a pile of claims naming a
 * handle cannot use up GitHub's 60 unauthenticated requests an hour. `forget()` drops every saved answer,
 * for a person's own "check again now".
 */
export type MemoFetch = typeof fetch & { forget(): void };

export function memoFetch(base: typeof fetch = fetch, ttlMs = PROOF_TTL_MS, now: () => number = Date.now): MemoFetch {
  const seen = new Map<string, { at: number; response: Promise<Response> }>();
  const wrapped = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method ?? "GET").toUpperCase();
    if (method !== "GET") return base(input, init);
    const hit = seen.get(url);
    if (hit && now() - hit.at < ttlMs) return hit.response.then((r) => r.clone());
    const response = base(input, init);
    seen.set(url, { at: now(), response });
    response.then((r) => !r.ok && seen.delete(url), () => seen.delete(url));
    return response.then((r) => r.clone());
  }) as typeof fetch;
  return Object.assign(wrapped, { forget: () => seen.clear() });
}
