import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { checkGist, fetchGist, findClaimGist, parseGistId, type GistAnswer } from "../src/features/claim/githubGist.js";

const saved = JSON.parse(readFileSync(new URL("./fixtures/gist-answer.json", import.meta.url), "utf8")) as GistAnswer;
const savedList = JSON.parse(readFileSync(new URL("./fixtures/user-gists-answer.json", import.meta.url), "utf8")) as {
  id: string;
  owner: { login: string };
  files: Record<string, { raw_url: string; size: number }>;
}[];
const OWNER = "rh-operator-bundle-bot";
const TEXT = "cartouche-v1|claim|9800|0x5fbdb2315678afecb367f032d93f642f64180aa3|github|rh-operator-bundle-bot|0x70997970c51812dc3a010c7d01b50e0d17dc79c8|7|1798675200";

function withContent(content: string, truncated = false): GistAnswer {
  const [name, file] = Object.entries(saved.files ?? {})[0];
  return { ...saved, files: { [name]: { ...file, content, truncated } } };
}

function answer(status: number, body: unknown): Response {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
}

describe("the saved gist answer", () => {
  it("has the fields the check reads", () => {
    expect(saved.owner?.login).toBe(OWNER);
    const file = Object.values(saved.files ?? {})[0];
    expect(file?.truncated).toBe(false);
    expect(typeof file?.content).toBe("string");
  });

  it("does not contain a claim text, so it fails as missing", () => {
    expect(checkGist(saved, OWNER, TEXT)).toMatchObject({ ok: false, reason: "missing" });
  });
});

describe("checkGist", () => {
  it("passes when the owner matches, in any case, and a file contains the text", () => {
    expect(checkGist(withContent(`My Cartouche claim:\n${TEXT}\n`), "RH-Operator-Bundle-Bot", TEXT)).toEqual({ ok: true });
  });

  it("names both accounts when the gist belongs to someone else", () => {
    const result = checkGist(withContent(TEXT), "alice", TEXT);
    expect(result).toMatchObject({ ok: false, reason: "owner", message: `That gist belongs to @${OWNER}, not @alice.` });
  });

  it("refuses a changed text and a file GitHub truncated", () => {
    expect(checkGist(withContent(TEXT.replace("|7|", "|8|")), OWNER, TEXT)).toMatchObject({
      message: "The gist doesn't contain your claim text. Paste it exactly as shown.",
    });
    expect(checkGist(withContent(TEXT, true), OWNER, TEXT)).toMatchObject({ ok: false, reason: "missing" });
  });
});

describe("parseGistId", () => {
  it("accepts an id or a gist link", () => {
    expect(parseGistId("a1eda964d67123e35c82beeff10f3839")).toBe("a1eda964d67123e35c82beeff10f3839");
    expect(parseGistId("https://gist.github.com/rh-operator-bundle-bot/a1eda964d67123e35c82beeff10f3839#file-x")).toBe(
      "a1eda964d67123e35c82beeff10f3839",
    );
  });

  it.each(["", "https://example.com/a1eda964d67123e35c82beeff10f3839", "not-a-gist"])("refuses %j", (raw) => {
    expect(() => parseGistId(raw)).toThrow("Paste the link of your gist");
  });
});

describe("GitHub answers", () => {
  it("reports a missing gist and the hourly limit in plain English", async () => {
    await expect(fetchGist("00", async () => answer(404, { message: "Not Found" }))).rejects.toThrow("That gist was not found");
    await expect(fetchGist("00", async () => answer(403, {}))).rejects.toThrow("60 checks an hour");
  });

  it("reads no file over 4,096 bytes: the saved list holds only large logs", async () => {
    const read: string[] = [];
    const fetchImpl = (async (url: string) => {
      read.push(url);
      return answer(200, url.startsWith("https://api.github.com/") ? savedList : TEXT);
    }) as typeof fetch;
    expect(await findClaimGist(OWNER, TEXT, fetchImpl)).toMatchObject({ ok: false, reason: "missing" });
    expect(read).toHaveLength(1);
  });

  it("finds the claim among a user's gists by reading the raw files", async () => {
    const list = savedList.map((g) => ({
      ...g,
      files: Object.fromEntries(Object.entries(g.files).map(([n, f]) => [n, { ...f, size: 200 }])),
    }));
    const rawOf = Object.values(list[1].files)[0].raw_url;
    const fetchImpl = (async (url: string) => {
      if (url.startsWith("https://api.github.com/users/")) return answer(200, list);
      return answer(200, url === rawOf ? `claim: ${TEXT}` : "something else");
    }) as typeof fetch;
    expect(await findClaimGist(OWNER, TEXT, fetchImpl)).toEqual({ ok: true });
    expect(await findClaimGist(OWNER, TEXT.replace("|7|", "|9|"), fetchImpl)).toMatchObject({ ok: false, reason: "missing" });
  });

  it("ignores gists owned by another account in the list", async () => {
    const others = savedList.map((g) => ({
      ...g,
      owner: { login: "someone-else" },
      files: Object.fromEntries(Object.entries(g.files).map(([n, f]) => [n, { ...f, size: 200 }])),
    }));
    const fetchImpl = (async (url: string) =>
      url.startsWith("https://api.github.com/") ? answer(200, others) : answer(200, TEXT)) as typeof fetch;
    expect(await findClaimGist(OWNER, TEXT, fetchImpl)).toMatchObject({ ok: false });
  });
});
