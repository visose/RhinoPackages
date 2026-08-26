import type { Catalog, Package } from "../catalog/types";

export function packageFixture(overrides: Partial<Package> = {}): Package {
  return {
    id: "ExamplePackage",
    version: "1.2.3",
    releasedAt: "2026-08-12T10:00:00Z",
    sourceUpdatedAt: "2026-08-12T11:00:00Z",
    authors: "Example Author",
    owners: [{ id: 42, name: "Example Publisher" }],
    downloads: 1234,
    description: "An example Rhino and Grasshopper package.",
    keywords: ["example", "geometry"],
    prerelease: false,
    status: "current",
    compatibility: [
      {
        platform: "windows",
        platformRaw: "win",
        rhinoVersion: { raw: "8", major: 8 },
        hosts: ["rhino", "grasshopper"],
      },
    ],
    ...overrides,
  };
}

export function catalogFixture(packages = [packageFixture()]): Catalog {
  return {
    schemaVersion: 2,
    fetchedAt: "2026-08-13T07:59:00Z",
    packages,
  };
}
