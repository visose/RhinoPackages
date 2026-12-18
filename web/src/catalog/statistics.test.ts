import { describe, expect, it } from "vitest";
import { catalogFixture, packageFixture } from "../test/fixture";
import { catalogStatistics } from "./statistics";
import type { Compatibility } from "./types";

describe("catalogStatistics", () => {
  it("uses the catalog date for new packages and does not report partial weekly totals", () => {
    const now = Date.parse(catalogFixture().fetchedAt);
    const catalog = catalogFixture([
      packageFixture({ addedAt: now, weekly: 25, downloads: 80 }),
      packageFixture({ addedAt: now - 30 * 86400000, weekly: 0, downloads: 20 }),
      packageFixture({ addedAt: now + 1, weekly: 0, downloads: 0 }),
    ]);
    expect(catalogStatistics(catalog)).toMatchObject({ recent: 1, weekly: 25, downloads: 100 });
    catalog.packages.push(packageFixture());
    expect(catalogStatistics(catalog).weekly).toBeUndefined();
  });
  it("partitions packages by known host without double counting", () => {
    const compatibility = (hosts: ("rhino" | "grasshopper" | "unknown")[]) => [
      {
        platform: "windows" as const,
        major: 8 as const,
        version: "1.2",
        hosts,
      },
    ];
    const catalog = catalogFixture([
      packageFixture({ id: "Rhino", compatibility: compatibility(["rhino"]) }),
      packageFixture({ id: "Grasshopper", compatibility: compatibility(["grasshopper"]) }),
      packageFixture({
        id: "Both",
        compatibility: compatibility(["rhino", "grasshopper"]),
      }),
      packageFixture({ id: "Unknown", compatibility: compatibility(["unknown"]) }),
      packageFixture({
        id: "RhinoWithUnknown",
        compatibility: compatibility(["rhino", "unknown"]),
      }),
    ]);
    const { types, versions } = catalogStatistics(catalog);
    expect(types).toEqual([
      { label: "Rhino only", count: 2 },
      { label: "Grasshopper only", count: 1 },
      { label: "Both", count: 1 },
      { label: "Other or undetected", count: 1 },
    ]);
    expect(versions.map((row) => row.count)).toEqual([0, 5, 0]);
  });

  it("counts each package once across eligible platforms and releases", () => {
    const windows: Compatibility = {
      platform: "windows",
      major: 8,
      version: "1",
      hosts: ["rhino"],
    };
    const macos: Compatibility = { ...windows, platform: "macos", major: 9 };
    const catalog = catalogFixture([
      packageFixture({ id: "Both", compatibility: [windows, macos, { ...macos, version: "2" }] }),
      packageFixture({ id: "Win", compatibility: [windows, { ...macos, targetedOnly: true }] }),
      packageFixture({ id: "Mac", compatibility: [macos] }),
      packageFixture({ id: "Unknown", compatibility: [] }),
    ]);
    expect(catalogStatistics(catalog).platforms).toEqual({
      both: 1,
      windows: 1,
      macos: 1,
      unknown: 1,
    });
  });
});
