import {
  hostValues,
  platformValues,
  rhinoVersionValues,
  type Catalog,
  type Package,
} from "./types.ts";
import { isPackageId, isWebUrl } from "./validation.ts";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function array(input: unknown, valid: (value: unknown) => boolean) {
  return Array.isArray(input) && input.every(valid);
}

function timestamp(value: unknown) {
  return typeof value === "number" && Number.isFinite(new Date(value).getTime());
}

function count(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function validBuild(f: unknown) {
  return (
    record(f) &&
    typeof f.version === "string" &&
    (f.releasedAt === undefined || timestamp(f.releasedAt)) &&
    platformValues.some((platform) => platform === f.platform) &&
    rhinoVersionValues.some((major) => major === f.major) &&
    (f.inferred === undefined || f.inferred === true) &&
    (f.targetedOnly === undefined || (f.targetedOnly === true && !f.inferred)) &&
    (f.prerelease === undefined || typeof f.prerelease === "boolean") &&
    array(f.hosts, (h) => h === "unknown" || hostValues.some((host) => host === h))
  );
}

function validPackage(p: unknown): p is Package {
  return (
    record(p) &&
    isPackageId(p.id) &&
    typeof p.version === "string" &&
    typeof p.authors === "string" &&
    typeof p.description === "string" &&
    timestamp(p.releasedAt) &&
    timestamp(p.addedAt) &&
    (p.iconUrl === undefined || isWebUrl(p.iconUrl)) &&
    count(p.downloads) &&
    (p.weekly === undefined || count(p.weekly)) &&
    typeof p.prerelease === "boolean" &&
    (p.status === "current" || p.status === "stale") &&
    array(p.keywords, (k) => typeof k === "string") &&
    array(p.owners, (o) => record(o) && count(o.id) && typeof o.name === "string") &&
    array(p.compatibility, validBuild)
  );
}

// The browser gets only the search projection. Keep the full schema validator on the build side.
export function isIndex(input: unknown): input is Catalog {
  if (
    !record(input) ||
    typeof input.fetchedAt !== "string" ||
    !Number.isFinite(Date.parse(input.fetchedAt)) ||
    typeof input.weekly !== "boolean" ||
    !Array.isArray(input.packages) ||
    input.packages.length === 0
  )
    return false;
  const ids = new Set<string>();
  for (const pkg of input.packages) {
    if (!validPackage(pkg)) return false;
    const id = pkg.id.toLowerCase();
    if (ids.has(id)) return false;
    ids.add(id);
  }
  return true;
}

export async function loadIndex(signal: AbortSignal) {
  const response = await fetch("/search.json", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  });
  if (response.status !== 200) throw new Error("Search is unavailable.");
  const data: unknown = await response.json();
  if (!isIndex(data)) throw new SyntaxError("Invalid search index");
  return data;
}
