import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import { packagePath } from "../src/catalog/format.ts";
import { parseCatalog, type RecordData } from "../src/catalog/parse.ts";
import { site, sitemapUrls } from "../src/links.ts";

const file = resolve("artifacts/catalog.json");
const output = resolve("artifacts/web");

function get(path: string, timeout: number) {
  return fetch(site + path, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
  });
}

async function deployedCatalog() {
  const response = await get("/catalog.json", 60000);
  if (response.status !== 200) throw new Error("Production catalog returned " + response.status);
  return Buffer.from(await response.arrayBuffer());
}

export async function publish(previous: Buffer, expected: Buffer, upload: () => void) {
  if (!(await deployedCatalog()).equals(previous))
    throw new Error("Production changed during the build. Refusing to overwrite it.");
  upload();
  for (let attempt = 0; attempt < 12; attempt++) {
    if (attempt) await delay(5000);
    try {
      if ((await deployedCatalog()).equals(expected)) return;
    } catch (error) {
      if (attempt === 11) throw error;
    }
  }
  throw new Error("Published catalog did not match this build.");
}

export function changedUrls(previous: RecordData[], current: RecordData[]) {
  // Ignore counters and transient sync status, but include corrections to older builds.
  const content = (pkg: RecordData) => ({
    ...pkg,
    downloads: undefined,
    weekly: undefined,
    status: undefined,
  });
  const old = new Map(previous.map((pkg) => [pkg.id, content(pkg)]));
  const changed: string[] = [];
  for (const pkg of current) {
    if (!isDeepStrictEqual(old.get(pkg.id), content(pkg))) changed.push(pkg.id);
    old.delete(pkg.id);
  }
  return [...changed, ...old.keys()].map((id) => site + packagePath(id));
}

export async function firstSubmission(key: string) {
  const response = await get("/" + key + ".txt", 10000);
  if (response.status === 404) return true;
  if (response.status !== 200 || (await response.text()).trim() !== key)
    throw new Error("Could not verify the previous IndexNow file.");
  return false;
}

export async function notifyIndexNow(key: string, urls: string[]) {
  for (let i = 0; i < urls.length; i += 10000) {
    const urlList = urls.slice(i, i + 10000);
    const response = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ host: new URL(site).hostname, key, urlList }),
    });
    if (response.status !== 200 && response.status !== 202)
      throw new Error("IndexNow returned " + response.status);
    console.log("IndexNow received " + urlList.length + " URLs (HTTP " + response.status + ").");
  }
}

function packages(raw: Buffer) {
  return parseCatalog(JSON.parse(raw.toString())).packages;
}

async function run() {
  const args = process.argv.slice(2);
  const deploy = args[0] === "--publish";
  if (args.length && (!deploy || args.length > 1)) throw new Error("Expected [--publish].");
  const { SWA_CLI_DEPLOYMENT_TOKEN: token, INDEXNOW_KEY: key, ...env } = process.env;
  if (deploy && !token) throw new Error("The deployment token is missing.");
  if (deploy && key && !/^[a-zA-Z0-9-]{8,128}$/.test(key)) throw new Error("Invalid IndexNow key.");

  console.time("Catalog download");
  const previous = await deployedCatalog();
  console.timeEnd("Catalog download");
  writeFileSync(file, previous, { flag: "wx" });
  execFileSync("dotnet", ["sync/RhinoPackages.Sync.dll", file], { stdio: "inherit", env });

  console.time("Site build including verification");
  execFileSync(process.execPath, ["--run", "build"], { cwd: "web", stdio: "inherit", env });
  console.timeEnd("Site build including verification");
  if (!deploy) return;

  const current = readFileSync(file);
  let initial = false;
  if (key) {
    writeFileSync(resolve(output, key + ".txt"), key, { flag: "wx" });
    try {
      initial = await firstSubmission(key).catch(() => firstSubmission(key));
    } catch {
      console.warn(
        "IndexNow ownership check failed. Sending changes only; verify initial submission.",
      );
    }
  }
  await publish(previous, current, () => {
    console.time("Site upload");
    execFileSync("StaticSitesClient", [], {
      cwd: resolve("artifacts"),
      stdio: "inherit",
      env: {
        ...env,
        DEPLOYMENT_PROVIDER: "SwaCli",
        DEPLOYMENT_ACTION: "upload",
        DEPLOYMENT_TOKEN: token,
        SKIP_APP_BUILD: "true",
        SKIP_API_BUILD: "true",
        REPOSITORY_BASE: output,
        APP_LOCATION: output,
        CONFIG_FILE_LOCATION: output,
      },
    });
    console.timeEnd("Site upload");
  });
  console.log("Verified production catalog.");
  if (!key) return;
  try {
    const urls = initial
      ? sitemapUrls(readFileSync(resolve(output, "sitemap.xml"), "utf8"))
      : changedUrls(packages(previous), packages(current));
    await notifyIndexNow(key, urls);
  } catch (error) {
    console.warn(
      "IndexNow notification failed:",
      error instanceof Error ? error.message : "unknown error",
    );
  }
}

if (import.meta.main) await run();
