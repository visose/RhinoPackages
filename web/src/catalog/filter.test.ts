import { describe, expect, it } from "vitest";
import {
  buildSummary,
  cardCompatibility,
  packageMatchesCompatibility,
  updatedAt,
} from "./compatibility";
import { countPackages, selectPackages } from "./filter";
import { defaultControls, parseControls } from "./query";
import type { Compatibility } from "./types";
import { packageFixture } from "../test/fixture";

describe("package search descriptions", () => {
  it("groups platforms only when their targeted and inferred versions agree", () => {
    const windows: Compatibility = { platform: "windows", major: 8, version: "1", hosts: [] };
    const mac: Compatibility = { ...windows, platform: "macos" };
    expect(buildSummary([windows, mac])).toEqual({
      systems: ["Windows", "macOS"],
      text: "Windows and macOS: tagged for Rhino 8.",
    });
    expect(buildSummary([windows, mac, { ...mac, major: 9, inferred: true }]).text).toBe(
      "Windows: tagged for Rhino 8. macOS: tagged for Rhino 8; inferred for Rhino 9.",
    );
    expect(buildSummary([])).toEqual({ systems: [], text: "" });
  });

  it("mentions explicitly tagged alternatives even when Yak prefers another release", () => {
    const preferred: Compatibility = {
      platform: "windows",
      major: 9,
      version: "2",
      inferred: true,
      hosts: ["rhino"],
    };
    expect(
      buildSummary([
        preferred,
        { platform: "windows", major: 9, version: "1", targetedOnly: true, hosts: ["rhino"] },
      ]).text,
    ).toBe("Windows: tagged for Rhino 9.");
  });
});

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

  it("retains matching historical builds and only accepts stable targets when requested", () => {
    const pkg = packageFixture({
      compatibility: [
        { platform: "windows", major: 9, hosts: ["rhino"], version: "2.0-beta", prerelease: true },
        { platform: "windows", major: 8, hosts: ["grasshopper"], version: "1.0" },
      ],
    });
    expect(cardCompatibility(pkg, { ...defaultControls, rhinoVersions: [8] }).versions).toEqual([
      "1.0",
    ]);
    expect(
      packageMatchesCompatibility(pkg, { ...defaultControls, rhinoVersions: [9], stable: true }),
    ).toBe(false);
    expect(
      packageMatchesCompatibility(pkg, {
        ...defaultControls,
        rhinoVersions: [8, 9],
        hosts: ["rhino"],
      }),
    ).toBe(false);
  });

  it("shows all supported targets on filtered cards but only the matching release", () => {
    const pkg = packageFixture({
      compatibility: [
        { platform: "windows", major: 9, hosts: ["rhino"], version: "2.0-beta", prerelease: true },
        { platform: "macos", major: 7, hosts: ["grasshopper"], version: "1.0" },
      ],
    });
    const controls = parseControls(new URLSearchParams("platform=macos&rhino=7&host=grasshopper"));
    expect(selectPackages([pkg], controls).total).toBe(1);
    const card = cardCompatibility(pkg, controls);
    expect(card.versions).toEqual(["1.0"]);
    expect(card.prerelease).toBe(false);
    expect(card.options.map((o) => o.value)).toEqual([
      "windows",
      "macos",
      7,
      9,
      "rhino",
      "grasshopper",
    ]);
    expect(selectPackages([pkg], { ...controls, platforms: ["windows"] }).total).toBe(0);
  });

  it("keeps the selected platform when showing icons for other Rhino versions", () => {
    const pkg = packageFixture({
      compatibility: [
        { major: 9, platform: "windows", version: "2", hosts: ["rhino"] },
        { major: 9, platform: "macos", version: "1", inferred: true, hosts: ["rhino"] },
        { major: 8, platform: "macos", version: "1", hosts: ["rhino"] },
      ],
    });
    const controls = parseControls(new URLSearchParams("rhino=8&platform=macos"));
    const card = cardCompatibility(pkg, controls);
    expect(card.options.find((o) => o.value === 9)?.inferred).toBe(true);
  });

  it("keeps the targeted build separate from Yak’s preferred stable release", () => {
    const pkg = packageFixture({
      compatibility: [
        { major: 9, platform: "windows", version: "2", inferred: true, hosts: ["rhino"] },
        { major: 9, platform: "macos", version: "2", inferred: true, hosts: ["rhino"] },
        {
          major: 9,
          platform: "windows",
          version: "3-beta",
          releasedAt: 300,
          prerelease: true,
          targetedOnly: true,
          hosts: ["grasshopper"],
        },
      ],
    });
    const win = parseControls(new URLSearchParams("rhino=9&platform=windows"));
    const mac = { ...win, platforms: ["macos"] as const };
    expect(cardCompatibility(pkg, win).versions).toEqual(["2"]);
    expect(cardCompatibility(pkg, win).options.map((o) => o.value)).not.toContain("grasshopper");
    expect(
      cardCompatibility(pkg, { ...win, targeted: true }).options.map((o) => o.value),
    ).toContain("grasshopper");
    expect(cardCompatibility(pkg, mac).options.find((o) => o.value === 9)?.inferred).toBe(true);
    expect(cardCompatibility(pkg, win).options.find((o) => o.value === 9)?.inferred).toBe(true);
    const targeted = cardCompatibility(pkg, { ...win, targeted: true });
    expect(targeted.versions).toEqual(["3-beta"]);
    expect(updatedAt(pkg, { ...win, targeted: true })).toBe(300);
    expect(targeted.options.find((o) => o.value === 9)?.inferred).toBe(false);
    expect(selectPackages([pkg], { ...win, targeted: true, stable: true }).total).toBe(0);
    expect(selectPackages([pkg], { ...mac, targeted: true }).total).toBe(0);
    expect(selectPackages([pkg], { ...win, hosts: ["grasshopper"] }).total).toBe(0);
    const stable = cardCompatibility(pkg, { ...win, stable: true });
    expect(stable.options.find((o) => o.value === 9)?.inferred).toBe(true);
  });

  it("does not advertise prerelease-only platforms, hosts or Rhino versions in stable results", () => {
    const pkg = packageFixture({
      compatibility: [
        { platform: "windows", major: 8, hosts: ["rhino"], version: "1.0" },
        {
          platform: "macos",
          major: 9,
          hosts: ["grasshopper"],
          version: "2-beta",
          prerelease: true,
        },
      ],
    });
    const card = cardCompatibility(pkg, { ...defaultControls, stable: true });
    expect(card.options.map((o) => o.value)).toEqual(["windows", 8, "rhino"]);
    expect(card.versions).toEqual(["1.0"]);
  });

  it("sorts by real weekly downloads, then lifetime, and puts missing periods last", () => {
    const pkgs = [
      packageFixture({ id: "Newbie" }),
      packageFixture({ id: "B", weekly: 0 }),
      packageFixture({ id: "A", weekly: 0 }),
      packageFixture({ id: "C", downloads: 2000, weekly: 0 }),
      packageFixture({ id: "D", weekly: 1 }),
    ];
    expect(
      selectPackages(pkgs, { ...defaultControls, sort: "weekly" }).packages.map((p) => p.id),
    ).toEqual(["D", "C", "A", "B", "Newbie"]);
  });

  it("preserves platform and Rhino version relationships", () => {
    const pkg = packageFixture({
      compatibility: [
        {
          platform: "windows",
          major: 7,
          version: "1.0",
          hosts: ["rhino"],
        },
        {
          platform: "macos",
          major: 8,
          version: "1.0",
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

  it("ranks name matches ahead of more popular mentions, ignoring separators", () => {
    const packages = [
      packageFixture({ id: "Tools", description: "For Open Nest", downloads: 1000 }),
      packageFixture({ id: "Open-Nest.Tools", downloads: 100 }),
      packageFixture({ id: "OpenNest", downloads: 1 }),
    ];
    const controls = parseControls(new URLSearchParams("search=open+nest"));
    expect(selectPackages(packages, controls).packages.map((pkg) => pkg.id)).toEqual([
      "OpenNest",
      "Open-Nest.Tools",
      "Tools",
    ]);
    expect(selectPackages(packages, { ...controls, sort: "downloads" }).packages[0]?.id).toBe(
      "Tools",
    );
  });

  it("matches terms across publishers and keywords and clamps a stale page", () => {
    const pkg = packageFixture();
    const preview = packageFixture({ id: "Preview", prerelease: true });
    const results = selectPackages([pkg, preview], {
      ...defaultControls,
      search: "publisher  GEOMETRY",
      stable: true,
      page: 15,
    });
    expect(results.packages).toEqual([pkg]);
    expect(results.page).toBe(0);
  });

  it("ranks exact tags above incidental prefixes without burying named packages", () => {
    const packages = [
      packageFixture({ id: "Urbano", downloads: 1000 }),
      packageFixture({ id: "Robots", keywords: ["UR"], downloads: 100 }),
      packageFixture({ id: "UR-Tools", downloads: 10 }),
      packageFixture({ id: "UR", downloads: 1 }),
    ];
    const results = selectPackages(packages, { ...defaultControls, search: "ur" });
    expect(results.packages.map((pkg) => pkg.id)).toEqual(["UR", "UR-Tools", "Robots", "Urbano"]);
  });

  it("ignores separators in whole keywords but not in descriptions", () => {
    const tagged = packageFixture({ id: "Krill", keywords: ["Point-Cloud"], downloads: 1 });
    const incidental = packageFixture({ id: "WebTool", keywords: ["endpoint", "cloud"] });
    const packages = [incidental, tagged];
    for (const search of ["point cloud", "pointcloud", "point_cloud", "point.cloud"]) {
      expect(selectPackages(packages, { ...defaultControls, search }).packages[0]).toBe(tagged);
      expect(countPackages(packages, { ...defaultControls, search: "krill " + search })).toBe(1);
    }
    const other = packageFixture({ description: "Rhino inside a workflow" });
    expect(countPackages([other], { ...defaultControls, search: "Rhino.Inside" })).toBe(0);
  });

  it("matches accented names and text without changing the displayed spelling", () => {
    const pkg = packageFixture({
      owners: [{ id: 1, name: "Diego Apellániz" }],
      authors: "Ömer",
      description: "Façades",
    });
    const search = "APELLANIZ Omer facades";
    expect(selectPackages([pkg], { ...defaultControls, search }).packages).toEqual([pkg]);
    expect(pkg.owners[0]?.name).toBe("Diego Apellániz");
  });

  it("suggests a single edit to an eligible package name only on empty searches", () => {
    const robots = packageFixture({ id: "Robots" });
    for (const search of ["robts", "robotos", "robats", "robtos"]) {
      const results = selectPackages([robots], { ...defaultControls, search });
      expect(results.total).toBe(0);
      expect(results.suggestion).toBe("Robots");
    }
    const controls = { ...defaultControls, search: "robts" };
    const match = packageFixture({ description: "Mentions robts" });
    expect(selectPackages([robots, match], controls).suggestion).toBeUndefined();
    expect(selectPackages([robots], { ...controls, owner: 9 }).suggestion).toBeUndefined();
    expect(selectPackages([robots], { ...controls, search: "rabtz" }).suggestion).toBeUndefined();
  });

  it("uses the displayed release date for latest release order", () => {
    const older = packageFixture({ id: "Older" });
    const latest = packageFixture({ id: "Latest", releasedAt: Date.parse("2026-09-01T00:00:00Z") });
    expect(
      selectPackages([older, latest], { ...defaultControls, sort: "updated" }).packages,
    ).toEqual([latest, older]);
  });

  it("sorts by the matching release, not a newer build for a different setup", () => {
    const multi = packageFixture({
      id: "Multi",
      version: "2",
      releasedAt: 300,
      compatibility: [
        { major: 9, platform: "windows", hosts: ["rhino"], version: "2" },
        { major: 8, platform: "windows", hosts: ["rhino"], version: "1", releasedAt: 100 },
      ],
    });
    const other = packageFixture({ id: "Other", releasedAt: 200 });
    const packages = [multi, other];
    const controls = parseControls(new URLSearchParams("sort=updated&rhino=8"));
    expect(updatedAt(multi, controls)).toBe(100);
    expect(selectPackages(packages, controls).packages).toEqual([other, multi]);
    expect(selectPackages(packages, { ...controls, rhinoVersions: [] }).packages).toEqual(packages);
  });

  it("previews every match across pages and uses fresh text after a catalog refresh", () => {
    const packages = Array.from({ length: 31 }, (_, id) => packageFixture({ id: "Tool" + id }));
    const controls = { ...defaultControls, search: "geometry", page: 1 };
    expect(countPackages(packages, controls)).toBe(31);
    expect(selectPackages(packages, { ...controls, page: 0 }).packages).toHaveLength(30);
    expect(selectPackages(packages, controls).packages).toHaveLength(31);
    const refreshed = packages.map((pkg) => ({ ...pkg, keywords: [] }));
    expect(countPackages(refreshed, controls)).toBe(0);
  });
});
