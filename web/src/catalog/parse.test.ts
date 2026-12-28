import { expect, it } from "vitest";
import { parseCatalog, summarize } from "./parse";
import { cardDescription, packageBadges } from "./format";
import { isIndex } from "./searchIndex";
import { versionLabel } from "./compatibility";
import { descriptionHtml, plainDescription } from "./content";

const fetchedAt = "2026-11-30T12:00:00Z";
const file = {
  filename: "Example-any-any.yak",
  platform: "any",
  rhinoVersion: { raw: "any" },
  targets: [
    { major: 7, platform: "windows" },
    { major: 9, platform: "macos" },
  ],
  hosts: ["rhino"],
  url: "https://files.mcneel.com/files/Example.yak",
};
const release = { version: "1.0.0", releasedAt: fetchedAt, prerelease: false, files: [file] };
const record = {
  id: "Example",
  version: "1.0.0",
  sourceUpdatedAt: fetchedAt,
  authors: "Me",
  owners: [],
  downloads: 123,
  description: "Test",
  keywords: [],
  status: "current",
  releases: [release],
  weekly: 7,
};
const catalog = { schemaVersion: 3, sourceCount: 1, fetchedAt, packages: [record] };

it("projects universal files onto only the targets they won", () => {
  const packages = parseCatalog(catalog).packages.map((p) => summarize(p));
  expect(packages[0]?.compatibility.map((f) => [f.major, f.platform])).toEqual([
    [7, "windows"],
    [9, "macos"],
  ]);
  expect(packages[0]?.weekly).toBe(7);
  expect(isIndex({ weekly: false, packages, fetchedAt })).toBe(true);
  expect(isIndex({ weekly: false, packages: [], fetchedAt })).toBe(false);
  expect(isIndex({ weekly: false, packages: [...packages, ...packages], fetchedAt })).toBe(false);
  for (const invalid of [
    record,
    { ...packages[0], iconUrl: "https://example.org@other.example/icon.png" },
    { ...packages[0], iconUrl: "https://" },
    { ...packages[0], releasedAt: 1e40 },
    { ...packages[0], id: ".." },
    { ...packages[0], downloads: -1 },
  ]) {
    expect(isIndex({ weekly: false, packages: [invalid], fetchedAt })).toBe(false);
  }
});
it("keeps service release cutoffs local to the tagged major", () => {
  const latest = {
    ...file,
    rhinoVersion: { raw: "rh8_21", major: 8, minor: 21 },
    targets: [
      { major: 8, platform: "windows" },
      { major: 9, platform: "windows" },
    ],
  };
  const earlier = {
    ...file,
    rhinoVersion: { raw: "rh6_35", major: 6, minor: 35 },
    targets: [{ major: 8, platform: "windows", maxMinor: 20 }],
  };
  const parse = (files: unknown[]) =>
    parseCatalog({ ...catalog, packages: [{ ...record, releases: [{ ...release, files }] }] });
  const [pkg] = parse([earlier, latest]).packages.map((p) => summarize(p));
  expect(pkg?.compatibility.map((f) => [f.major, f.inferred])).toEqual([
    [8, undefined],
    [9, true],
  ]);
  expect(versionLabel(8, 0, 20)).toBe("Rhino 8.0–8.20");
  expect(versionLabel(8, 21)).toBe("Rhino 8.21+");
  expect(versionLabel(9)).toBe("Rhino 9");
  expect(() =>
    parse([latest, { ...earlier, targets: [{ major: 8, platform: "windows", maxMinor: 21 }] }]),
  ).toThrow();
  expect(() => parse([{ ...latest, targets: [{ major: 7, platform: "windows" }] }])).toThrow();
});

it("drops invalid publisher links without dropping the package", () => {
  const packages = [
    {
      ...record,
      iconUrl: "https://example.org/icon?size=32&To%6Ben",
      homepageUrl: "https://example.123/",
    },
    {
      ...record,
      id: "Other",
      iconUrl: "https://example.org/logo.png",
      homepageUrl: "javascript:alert(1)",
    },
  ];
  const result = parseCatalog({ ...catalog, sourceCount: 2, packages });
  expect(result.packages[0]?.iconUrl).toBeUndefined();
  expect(result.packages[0]?.homepageUrl).toBeUndefined();
  expect(result.packages[1]?.iconUrl).toBe("https://example.org/logo.png");
  expect(result.packages[1]?.homepageUrl).toBeUndefined();
});

it("rejects unsafe downloads, invalid dates, duplicate targets and negative counts", () => {
  for (const patch of [
    { internalNotes: "Not part of the public schema" },
    { sourceUpdatedAt: "bad" },
    {
      releases: [
        { ...release, files: [{ ...file, url: "https://not-mcneel.example/download.yak" }] },
      ],
    },
    { releases: [{ ...release, files: [file, file] }] },
    { weekly: -1 },
  ])
    expect(() => parseCatalog({ ...catalog, packages: [{ ...record, ...patch }] })).toThrow();
});
it("keeps basic Markdown without scripts, images or unsafe links", () => {
  const html = descriptionHtml(
    "**Example** [Link](https://example.com) <script>bad()</script> <a href='javascript:bad()'>bad</a> <img src=x onerror=bad()> [name](https://example.org@other.example/) [More](https://example.org)",
  );
  expect(plainDescription(html)).toBe("Example Link bad name More");
  expect(html).toContain("<strong>Example</strong>");
  expect(html).toContain('href="https://example.com"');
  expect(html).toContain(">More</a>");
  expect(html).not.toMatch(/script|bad\(\)|<img|onerror|other\.example/);
});

it("keeps badge links stable and shortens only the visible build hash", () => {
  const version = "2.0.0-beta+0123456789abcdef";
  const releases = [{ ...release, version, prerelease: true }];
  const { packages } = parseCatalog({ ...catalog, packages: [{ ...record, releases }] });
  const badges = packages.map(summarize).flatMap(packageBadges);
  expect(badges[0]).toMatchObject({ path: "Example", value: "123" });
  expect(badges[1]).toMatchObject({
    path: "version/Example",
    label: "pre-release",
    value: "2.0.0-beta+0123456…",
    title: "pre-release " + version,
  });
});

it("keeps short descriptions intact and ends long previews on a sentence or word boundary", () => {
  const intro = "Create, edit and simulate robot programs in Rhino 8.";
  expect(cardDescription(intro)).toBe(intro);
  expect(cardDescription(intro + " " + "More details ".repeat(20))).toBe(intro);
  expect(cardDescription("Package ".repeat(30))).toMatch(/Package…$/);
  expect(cardDescription("Meshes, surfaces, curves, and points", 27)).toBe(
    "Meshes, surfaces, curves…",
  );
});

it("preserves inline punctuation and separates blocks in card descriptions", () => {
  const html = descriptionHtml(
    "**Rhino**'s _tools_, [docs](https://example.org) & `A<B`.\nNew line.\n\n- First\n- Next",
  );
  expect(plainDescription(html)).toBe("Rhino's tools, docs & A<B. New line. First Next");
});
