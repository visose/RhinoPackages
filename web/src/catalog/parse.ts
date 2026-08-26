import type {
  Catalog,
  Compatibility,
  Host,
  Owner,
  PackageStatus,
  Package,
  Platform,
  RhinoVersion,
} from "./types";

type JsonObject = Record<string, unknown>;

export function parseCatalog(value: unknown): Catalog {
  const data = object(value, "catalog");
  if (data.schemaVersion !== 2) throw invalid("catalog.schemaVersion");

  return {
    schemaVersion: 2,
    fetchedAt: string(data.fetchedAt, "catalog.fetchedAt"),
    packages: array(data.packages, "catalog.packages").map(parsePackage),
  };
}

function parsePackage(value: unknown, index: number): Package {
  const path = `catalog.packages[${index}]`;
  const data = object(value, path);
  const iconUrl = url(data.iconUrl, `${path}.iconUrl`);
  const homepageUrl = url(data.homepageUrl, `${path}.homepageUrl`);
  const compatibility = array(data.compatibility, `${path}.compatibility`).map(
    (item, compatibilityIndex) =>
      parseCompatibility(item, `${path}.compatibility[${compatibilityIndex}]`),
  );
  if (compatibility.length === 0) throw invalid(`${path}.compatibility`);

  return {
    id: string(data.id, `${path}.id`),
    version: string(data.version, `${path}.version`),
    releasedAt: string(data.releasedAt, `${path}.releasedAt`),
    sourceUpdatedAt: string(data.sourceUpdatedAt, `${path}.sourceUpdatedAt`),
    authors: string(data.authors, `${path}.authors`),
    owners: array(data.owners, `${path}.owners`).map((owner, ownerIndex) =>
      parseOwner(owner, `${path}.owners[${ownerIndex}]`),
    ),
    downloads: number(data.downloads, `${path}.downloads`),
    iconUrl,
    homepageUrl,
    description: string(data.description, `${path}.description`),
    keywords: array(data.keywords, `${path}.keywords`).map((keyword, keywordIndex) =>
      string(keyword, `${path}.keywords[${keywordIndex}]`),
    ),
    prerelease: boolean(data.prerelease, `${path}.prerelease`),
    status: choice<PackageStatus>(data.status, `${path}.status`, ["current", "stale"]),
    compatibility,
  };
}

function parseOwner(value: unknown, path: string): Owner {
  const data = object(value, path);
  return {
    id: number(data.id, `${path}.id`),
    name: string(data.name, `${path}.name`),
  };
}

function parseCompatibility(value: unknown, path: string): Compatibility {
  const data = object(value, path);
  return {
    platform: choice<Platform>(data.platform, `${path}.platform`, [
      "windows",
      "macos",
      "any",
      "unknown",
    ]),
    platformRaw: string(data.platformRaw, `${path}.platformRaw`),
    rhinoVersion: parseRhinoVersion(data.rhinoVersion, `${path}.rhinoVersion`),
    hosts: array(data.hosts, `${path}.hosts`).map((host, hostIndex) =>
      choice<Host>(host, `${path}.hosts[${hostIndex}]`, ["rhino", "grasshopper", "unknown"]),
    ),
  };
}

function parseRhinoVersion(value: unknown, path: string): RhinoVersion {
  const data = object(value, path);
  const major = optionalNumber(data.major, `${path}.major`);
  return {
    raw: string(data.raw, `${path}.raw`),
    major,
  };
}

function object(value: unknown, path: string): JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw invalid(path);
  return value as JsonObject;
}

function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw invalid(path);
  return value;
}

function string(value: unknown, path: string): string {
  if (typeof value !== "string") throw invalid(path);
  return value;
}

function boolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") throw invalid(path);
  return value;
}

function number(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw invalid(path);
  return value;
}

function optionalNumber(value: unknown, path: string): number | undefined {
  return value === undefined ? undefined : number(value, path);
}

function choice<T extends string>(value: unknown, path: string, values: readonly T[]): T {
  if (typeof value !== "string" || !values.includes(value as T)) throw invalid(path);
  return value as T;
}

function url(value: unknown, path: string): string | undefined {
  if (value === undefined) return undefined;
  const raw = string(value, path);
  let result: URL;
  try {
    result = new URL(raw);
  } catch {
    throw invalid(path);
  }
  if (result.protocol !== "http:" && result.protocol !== "https:") throw invalid(path);
  return result.href;
}

function invalid(path: string): Error {
  return new Error(`${path} is invalid`);
}
