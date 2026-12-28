import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { site } from "../src/links";
import { changedUrls, firstSubmission, notifyIndexNow, publish } from "./publish";

vi.mock("node:timers/promises", () => ({ setTimeout: () => Promise.resolve() }));
const request = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal("fetch", request);
});
afterEach(() => {
  vi.unstubAllGlobals();
  request.mockReset();
});

test("only a missing key file calls for the full sitemap", async () => {
  const key = crypto.randomUUID();
  request
    .mockResolvedValueOnce(new Response("", { status: 404 }))
    .mockResolvedValueOnce(new Response(key))
    .mockResolvedValueOnce(new Response("<html>Not found</html>"))
    .mockResolvedValueOnce(new Response("", { status: 503 }));
  expect(await firstSubmission(key)).toBe(true);
  expect(await firstSubmission(key)).toBe(false);
  await expect(firstSubmission(key)).rejects.toThrow();
  await expect(firstSubmission(key)).rejects.toThrow();
});

test("reports package edits, additions and removals, not counters or sync status", async () => {
  const pkg = {
    id: "Same",
    version: "1",
    authors: "",
    description: "",
    owners: [],
    keywords: [],
    sourceUpdatedAt: "2026-12-20T00:00:00Z",
    downloads: 10,
    weekly: 2,
    status: "current" as const,
    releases: [],
  };
  const urls = changedUrls(
    [pkg, { ...pkg, id: "Edited" }, { ...pkg, id: "Removed" }],
    [
      { ...pkg, downloads: 20, weekly: 7, status: "stale" },
      { ...pkg, id: "Edited", description: "Corrected" },
      { ...pkg, id: "New" },
    ],
  );
  expect(urls).toEqual(["Edited", "New", "Removed"].map((id) => site + "/packages/" + id + "/"));
  const key = crypto.randomUUID();
  await notifyIndexNow(key, []);
  expect(request).not.toHaveBeenCalled();
  request
    .mockResolvedValueOnce(new Response("", { status: 202 }))
    .mockResolvedValueOnce(new Response("", { status: 429 }));
  await notifyIndexNow(key, urls);
  expect(request).toHaveBeenCalledWith(
    "https://api.indexnow.org/indexnow",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ host: "www.rhinopackages.com", key, urlList: urls }),
    }),
  );
  await expect(notifyIndexNow(key, urls)).rejects.toThrow("429");
});

test("never overwrites a missing, partial or changed production catalog", async () => {
  const upload = vi.fn();
  for (const status of [404, 206, 200]) {
    request.mockResolvedValueOnce(new Response("different", { status }));
    await expect(publish(Buffer.from("old"), Buffer.from("new"), upload)).rejects.toThrow();
  }
  expect(upload).not.toHaveBeenCalled();
});

test("waits for the exact uploaded catalog, even if the first read is stale", async () => {
  request
    .mockResolvedValueOnce(new Response("old"))
    .mockResolvedValueOnce(new Response("old"))
    .mockResolvedValueOnce(new Response("new"));
  const upload = vi.fn();
  await publish(Buffer.from("old"), Buffer.from("new"), upload);
  expect(upload).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledTimes(3);
});

test("fails if the upload never becomes visible", async () => {
  request.mockImplementation(() => Promise.resolve(new Response("old")));
  await expect(publish(Buffer.from("old"), Buffer.from("new"), vi.fn())).rejects.toThrow(
    "did not match",
  );
});
