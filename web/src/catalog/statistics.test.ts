import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogFixture, packageFixture } from "../test/fixture";
import { catalogStatistics, isCatalogStale } from "./statistics";

describe("catalogStatistics", () => {
  it("partitions packages by known host without double counting", () => {
    const compatibility = (hosts: ("rhino" | "grasshopper" | "unknown")[]) => [
      {
        platform: "windows" as const,
        platformRaw: "win",
        rhinoVersion: { raw: "8", major: 8 },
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
    const statistics = Object.fromEntries(
      catalogStatistics(catalog).map(({ label, value }) => [label, value]),
    );

    expect(statistics).toMatchObject({
      "Packages listed": "5",
      "Rhino-only packages": "2",
      "Grasshopper-only packages": "1",
      "Rhino and Grasshopper packages": "1",
      "Other or undetected packages": "1",
    });
    expect(statistics).not.toHaveProperty("Catalog generated");
    expect(statistics).not.toHaveProperty("Registry packages");
  });
});

describe("isCatalogStale", () => {
  afterEach(() => vi.useRealTimers());

  it("uses the Yak registry fetch time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-13T21:00:00Z"));
    const catalog = catalogFixture();
    catalog.fetchedAt = "2026-08-13T08:00:00Z";

    expect(isCatalogStale(catalog)).toBe(true);
  });
});
