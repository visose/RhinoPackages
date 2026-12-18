import { test } from "vitest";
import assert from "node:assert/strict";
import { deployedCatalog, publish } from "./publish.mjs";

const old = Buffer.from("old");
const next = Buffer.from("new");

test("only an explicit bootstrap can start with a missing production catalog", async () => {
  const missing = () => new Response("", { status: 404 });
  await assert.rejects(deployedCatalog(false, missing), /404/);
  assert.equal(await deployedCatalog(true, missing), undefined);
  assert.deepEqual(await deployedCatalog(false, () => new Response(old)), old);
  await assert.rejects(
    deployedCatalog(false, () => new Response("{}", { status: 206 })),
    /206/,
  );
  await assert.rejects(
    deployedCatalog(true, () => new Response("old")),
    /already exists/,
  );
  await assert.rejects(
    deployedCatalog(true, () => new Response("", { status: 503 })),
    /503/,
  );
});

test("rejects overlapping and failed publications", async () => {
  await assert.rejects(
    publish(
      old,
      next,
      () => assert.fail(),
      () => next,
    ),
    /Production changed/,
  );
  await assert.rejects(
    publish(
      old,
      next,
      () => {
        throw new Error("Upload failed");
      },
      () => Buffer.from(old),
    ),
    /Upload failed/,
  );
  await assert.rejects(
    publish(
      old,
      next,
      () => {},
      () => old,
      () => {},
    ),
    /did not match/,
  );
});

test("waits for the exact uploaded catalog and supports the next run", async () => {
  const responses = [undefined, old, Buffer.from(next)];
  let uploads = 0;
  await publish(
    undefined,
    next,
    () => uploads++,
    () => responses.shift(),
    () => {},
  );
  await publish(
    next,
    old,
    () => uploads++,
    () => (uploads === 1 ? next : old),
  );
  assert.equal(uploads, 2);
});
