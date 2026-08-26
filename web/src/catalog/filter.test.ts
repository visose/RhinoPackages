import { describe, expect, it } from "vitest";
import { packageMatchesCompatibility, selectPackages } from "./filter";
import { defaultControls } from "./query";
import { packageFixture } from "../test/fixture";

describe("catalog filtering", () => {
  it("combines owner, search and compatibility filters", () => {
    const expected = packageFixture();
    const other = packageFixture({ id: "Other", owners: [{ id: 9, name: "Other" }] });
    const results = selectPackages([other, expected], {
      ...defaultControls,
      owner: 42,
      search: "geometry",
      platforms: ["windows"],
      rhinoVersions: [8],
      hosts: ["grasshopper"],
    });
    expect(results.packages.map((pkg) => pkg.id)).toEqual(["ExamplePackage"]);
  });

  it("treats raw Rhino any as compatible with selected major versions", () => {
    const pkg = packageFixture({
      compatibility: [
        {
          platform: "any",
          platformRaw: "any",
          rhinoVersion: { raw: "ANY" },
          hosts: ["rhino"],
        },
      ],
    });
    expect(
      packageMatchesCompatibility(pkg, {
        platforms: [],
        rhinoVersions: [7, 8, 9],
        hosts: [],
      }),
    ).toBe(true);
  });

  it("does not treat unknown compatibility as universal", () => {
    const pkg = packageFixture({
      compatibility: [
        {
          platform: "unknown",
          platformRaw: "future-os",
          rhinoVersion: { raw: "unknown" },
          hosts: ["unknown"],
        },
      ],
    });
    expect(
      packageMatchesCompatibility(pkg, {
        platforms: ["windows"],
        rhinoVersions: [8],
        hosts: ["rhino"],
      }),
    ).toBe(false);
  });

  it("preserves platform and Rhino version relationships", () => {
    const pkg = packageFixture({
      compatibility: [
        {
          platform: "windows",
          platformRaw: "win",
          rhinoVersion: { raw: "7", major: 7 },
          hosts: ["rhino"],
        },
        {
          platform: "macos",
          platformRaw: "mac",
          rhinoVersion: { raw: "8", major: 8 },
          hosts: ["rhino"],
        },
      ],
    });
    expect(
      packageMatchesCompatibility(pkg, {
        platforms: ["windows"],
        rhinoVersions: [8],
        hosts: [],
      }),
    ).toBe(false);
    expect(
      packageMatchesCompatibility(pkg, {
        platforms: ["macos"],
        rhinoVersions: [8],
        hosts: [],
      }),
    ).toBe(true);
  });

  it("sorts by downloads", () => {
    const packages = [
      packageFixture({ id: "First", downloads: 1 }),
      packageFixture({ id: "Second", downloads: 2 }),
    ];
    expect(selectPackages(packages, defaultControls).packages.map((pkg) => pkg.id)).toEqual([
      "Second",
      "First",
    ]);
  });
});
