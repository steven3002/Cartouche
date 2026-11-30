import { Refusal, REFUSALS } from "../../ui/refusals.js";

/** The fields of GitHub's `GET /gists/{id}` answer that the proof check reads. */
export interface GistAnswer {
  owner?: { login?: string } | null;
  files?: Record<string, { content?: string; truncated?: boolean } | null>;
}

export type GistCheck =
  | { ok: true }
  | { ok: false; reason: "owner"; message: string; owner: string }
  | { ok: false; reason: "missing"; message: string };

const GIST_ID_RE = /^[0-9a-f]{20,40}$/i;

/** Accepts a gist id or a gist.github.com link and returns the id. */
export function parseGistId(input: string): string {
  const trimmed = input.trim().replace(/[#?].*$/, "").replace(/\/+$/, "");
  const id = trimmed.split("/").pop() ?? "";
  if (!GIST_ID_RE.test(id)) throw new Refusal(REFUSALS.gistLink);
  if (trimmed.includes("/") && !/^(https?:\/\/)?gist\.github\.com\//i.test(trimmed)) throw new Refusal(REFUSALS.gistLink);
  return id.toLowerCase();
}

/**
 * Checks that the gist belongs to `handle` and that one of its files contains `claimText` whole.
 * A file GitHub returned only in part (`truncated`) does not count: claim texts are short.
 */
export function checkGist(gist: GistAnswer, handle: string, claimText: string): GistCheck {
  const owner = gist.owner?.login ?? "";
  if (owner.toLowerCase() !== handle.toLowerCase()) {
    return { ok: false, reason: "owner", owner, message: REFUSALS.gistOwner(owner || "nobody", handle) };
  }
  const found = Object.values(gist.files ?? {}).some(
    (file) => file && file.truncated !== true && typeof file.content === "string" && file.content.includes(claimText),
  );
  return found ? { ok: true } : { ok: false, reason: "missing", message: REFUSALS.claimTextMissing };
}

/** Fetches a public gist without authentication; GitHub allows 60 such requests an hour per address. */
export async function fetchGist(id: string, fetchImpl: typeof fetch = fetch): Promise<GistAnswer> {
  const res = await fetchImpl(`https://api.github.com/gists/${id}`, { headers: { accept: "application/vnd.github+json" } });
  if (res.status === 404) throw new Refusal(REFUSALS.gistNotFound);
  if (res.status === 403 || res.status === 429) throw new Refusal(REFUSALS.githubLimit);
  if (!res.ok) throw new Refusal(`GitHub answered with HTTP ${res.status}. Try again in a minute.`);
  return (await res.json()) as GistAnswer;
}

/** The fields of GitHub's `GET /users/{username}/gists` entries that the proof search reads. */
export interface GistListEntry {
  id: string;
  owner?: { login?: string } | null;
  files?: Record<string, { raw_url?: string; size?: number } | null>;
}

const MAX_FILE_BYTES = 4096;
const MAX_FILES_READ = 20;

/**
 * Finds the public gist that proves a claim when only the handle is known: one GitHub API request
 * lists the handle's latest 100 gists, then small files are read from gist.githubusercontent.com.
 */
export async function findClaimGist(handle: string, claimText: string, fetchImpl: typeof fetch = fetch): Promise<GistCheck> {
  const res = await fetchImpl(`https://api.github.com/users/${encodeURIComponent(handle)}/gists?per_page=100`, {
    headers: { accept: "application/vnd.github+json" },
  });
  if (res.status === 404) return { ok: false, reason: "missing", message: REFUSALS.gistNotFound };
  if (res.status === 403 || res.status === 429) throw new Refusal(REFUSALS.githubLimit);
  if (!res.ok) throw new Refusal(`GitHub answered with HTTP ${res.status}. Try again in a minute.`);
  const gists = (await res.json()) as GistListEntry[];

  let read = 0;
  for (const gist of gists) {
    if ((gist.owner?.login ?? "").toLowerCase() !== handle.toLowerCase()) continue;
    for (const file of Object.values(gist.files ?? {})) {
      if (!file?.raw_url || (file.size ?? 0) > MAX_FILE_BYTES || !file.raw_url.startsWith("https://gist.githubusercontent.com/")) continue;
      if (read++ >= MAX_FILES_READ) return { ok: false, reason: "missing", message: REFUSALS.claimTextMissing };
      const raw = await fetchImpl(file.raw_url);
      if (raw.ok && (await raw.text()).includes(claimText)) return { ok: true };
    }
  }
  return { ok: false, reason: "missing", message: REFUSALS.claimTextMissing };
}
