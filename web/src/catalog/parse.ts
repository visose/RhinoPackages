import { z } from "zod";
import {
  hostValues,
  platformValues,
  rhinoVersionValues,
  type Compatibility,
  type Package,
} from "./types.ts";
import { isPackageId, isWebUrl } from "./validation.ts";

const integer = z.int().nonnegative();
const timestamp = z.iso.datetime({ offset: true });
const webUrl = z.string().refine(isWebUrl);
const optionalWebUrl = webUrl.optional().catch(undefined);
const target = z.strictObject({
  major: z.literal(rhinoVersionValues),
  platform: z.enum(platformValues),
  maxMinor: integer.optional(),
  targetedOnly: z.literal(true).optional(),
});
const file = z.strictObject({
  filename: z.string().min(1),
  platform: z.enum([...platformValues, "any", "unknown"]),
  rhinoVersion: z.strictObject({
    raw: z.string().min(1),
    major: z.int().min(1).max(9).optional(),
    minor: integer.optional(),
  }),
  url: webUrl
    .refine((s) => {
      const u = URL.parse(s);
      return (
        u?.protocol === "https:" &&
        !u.port &&
        ["files.mcneel.com", "yak.rhino3d.com"].includes(u.hostname) &&
        u.pathname.toLowerCase().endsWith(".yak")
      );
    })
    .optional(),
  size: integer.optional(),
  createdAt: timestamp.optional(),
  inspectionFailed: z.literal(true).optional(),
  targets: z.array(target).min(1).optional(),
  hosts: z
    .array(z.enum([...hostValues, "unknown"]))
    .min(1)
    .optional(),
});
const release = z.strictObject({
  version: z.string().min(1),
  releasedAt: timestamp,
  prerelease: z.boolean(),
  files: z.array(file).min(1),
});
const record = z.strictObject({
  id: z.string().refine(isPackageId),
  version: z.string().min(1),
  sourceUpdatedAt: timestamp,
  authors: z.string(),
  owners: z.array(z.strictObject({ id: integer, name: z.string().min(1) })),
  downloads: integer,
  description: z.string(),
  keywords: z.array(z.string()),
  status: z.enum(["current", "stale"]),
  iconUrl: optionalWebUrl,
  homepageUrl: optionalWebUrl,
  license: z.string().optional(),
  releases: z.array(release).min(1),
  weekly: integer.optional(),
});
const schema = z.strictObject({
  schemaVersion: z.literal(3),
  fetchedAt: timestamp,
  sourceCount: integer,
  packages: z.array(record).min(1),
});

export type RecordData = z.infer<typeof record>;

export function parseCatalog(value: unknown) {
  const catalog = schema.parse(value);
  const ids = new Set<string>();
  for (const pkg of catalog.packages) {
    const id = pkg.id.toLowerCase();
    if (ids.has(id)) throw new Error("Duplicate package: " + pkg.id);
    ids.add(id);
    const targets = new Map<string, { min: number; max: number }[]>();
    for (const item of pkg.releases.flatMap((r) => r.files)) {
      const tag = item.rhinoVersion;
      if (tag.raw === "any" ? tag.major !== undefined || tag.minor !== undefined : !tag.major)
        throw new Error("Invalid Rhino tag: " + pkg.id);
      for (const t of item.targets ?? []) {
        const key = t.major + t.platform + (t.targetedOnly ? "-targeted" : "");
        const min = tag.major === t.major ? (tag.minor ?? 0) : 0;
        if (
          !item.hosts ||
          (t.maxMinor !== undefined && min > t.maxMinor) ||
          (item.platform !== "any" && item.platform !== t.platform) ||
          (tag.major !== undefined && tag.major > t.major) ||
          (t.targetedOnly && (tag.major !== t.major || t.maxMinor !== undefined))
        ) {
          throw new Error("Invalid recommended target: " + pkg.id + " " + key);
        }
        const ranges = targets.get(key) ?? [];
        ranges.push({ min, max: t.maxMinor ?? Infinity });
        targets.set(key, ranges);
      }
    }
    for (const [key, ranges] of targets) {
      let max = Infinity;
      for (const range of ranges.sort((a, b) => b.min - a.min)) {
        if (range.max !== max) throw new Error("Invalid recommended range: " + pkg.id + " " + key);
        max = range.min - 1;
      }
    }
  }
  if (ids.size > catalog.sourceCount) throw new Error("Invalid registry count");
  return catalog;
}

export function summarize(pkg: RecordData): Package {
  const first = pkg.releases[0];
  if (!first) throw new Error("Missing releases: " + pkg.id);
  const compatibility: Compatibility[] = [];
  let addedAt = Infinity;
  const releasedAt = Date.parse(first.releasedAt);
  for (const release of pkg.releases) {
    const date = Date.parse(release.releasedAt);
    addedAt = Math.min(addedAt, date);
    for (const file of release.files) {
      if (!file.targets || !file.hosts) continue;
      // A universal file might only win some targets. Never extend its host labels to other builds.
      for (const { major, platform, maxMinor, targetedOnly } of file.targets) {
        // Earlier service-release ranges belong on the download page, not in search.
        if (maxMinor !== undefined) continue;
        compatibility.push({
          platform,
          major,
          inferred: file.rhinoVersion.major !== major || undefined,
          targetedOnly,
          hosts: file.hosts,
          version: release.version,
          releasedAt: release === first ? undefined : date,
          prerelease: release.prerelease || undefined,
        });
      }
    }
  }
  const { id, authors, owners, downloads, description, keywords, status, iconUrl } = pkg;
  return {
    id,
    authors,
    owners,
    downloads,
    description,
    keywords,
    status,
    iconUrl,
    version: first.version,
    prerelease: first.prerelease,
    compatibility,
    addedAt,
    releasedAt,
    weekly: pkg.weekly,
  };
}
