import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";

export const site = "https://www.rhinopackages.com";

// A bootstrap may create missing state, never replace an existing or unreadable catalog.
export async function deployedCatalog(bootstrap, request = fetch) {
  const response = await request(site + "/catalog.json", {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(60000),
  });
  if (bootstrap && response.status === 404) return;
  if (response.status !== 200) throw new Error("Production catalog returned " + response.status);
  if (bootstrap) throw new Error("A catalog already exists. Run without --bootstrap.");
  return Buffer.from(await response.arrayBuffer());
}

export async function publish(previous, expected, upload, read = deployedCatalog, wait = delay) {
  const current = await read(previous === undefined);
  if (!isDeepStrictEqual(current, previous))
    throw new Error("Production changed during the build. Refusing to overwrite it.");
  await upload();
  for (let attempt = 0; attempt < 12; attempt++) {
    if (attempt) await wait(5000);
    try {
      if (isDeepStrictEqual(await read(false), expected)) return;
    } catch (error) {
      if (attempt === 11) throw error;
    }
  }
  throw new Error("Published catalog did not match this build.");
}
