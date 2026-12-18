import type { CompatibilityFilters } from "./query";
import {
  hostValues,
  platformValues,
  rhinoVersionValues,
  type Compatibility,
  type Package,
} from "./types";

export const platformNames = {
  windows: "Windows",
  macos: "macOS",
  any: "Windows & macOS",
  unknown: "Unknown platform",
};

export const hostNames = {
  rhino: "Rhino plugin",
  grasshopper: "Grasshopper",
  unknown: "Type not detected",
};

export const rhinoOptions = rhinoVersionValues.map(
  (value) => ({ key: "rhinoVersions", value, label: "Rhino " + value }) as const,
);

export const compatibilityOptions = [
  ...platformValues.map(
    (value) => ({ key: "platforms", value, label: platformNames[value] }) as const,
  ),
  ...rhinoOptions,
  ...hostValues.map((value) => ({ key: "hosts", value, label: hostNames[value] }) as const),
] as const;

export type CompatibilityValue = (typeof compatibilityOptions)[number]["value"];

function supports(item: Compatibility, value: CompatibilityValue) {
  if (typeof value === "number") return item.major === value;
  if (value === "windows" || value === "macos") return item.platform === value;
  return item.hosts.includes(value);
}

export function supportsOption(builds: readonly Compatibility[], value: CompatibilityValue) {
  return builds.some((item) => !item.targetedOnly && supports(item, value));
}

export function buildSummary(builds: readonly Compatibility[]) {
  const list = new Intl.ListFormat("en");
  const systems = [];
  const matches = new Map<string, string[]>();
  for (const platform of platformValues) {
    const selected = builds.filter((b) => b.platform === platform);
    if (!selected.length) continue;
    const name = platformNames[platform];
    systems.push(name);
    // Describe all available downloads, even when Yak prefers another release.
    const targeted = rhinoVersionValues.filter((v) =>
      selected.some((b) => b.major === v && !b.inferred),
    );
    const inferred = rhinoVersionValues.filter(
      (v) => !targeted.includes(v) && selected.some((b) => b.major === v),
    );
    const parts = [];
    if (targeted.length) parts.push("tagged for Rhino " + list.format(targeted.map(String)));
    if (inferred.length) parts.push("inferred for Rhino " + list.format(inferred.map(String)));
    const label = parts.join("; ");
    matches.set(label, [...(matches.get(label) ?? []), name]);
  }
  const text = Array.from(
    matches,
    ([versions, platforms]) => list.format(platforms) + ": " + versions + ".",
  ).join(" ");
  return { systems, text };
}

function eligible(item: Compatibility, filters: CompatibilityFilters) {
  return (
    (!filters.stable || !item.prerelease) &&
    (filters.targeted ? !item.inferred : !item.targetedOnly)
  );
}

function matches(item: Compatibility, filters: CompatibilityFilters) {
  return (
    eligible(item, filters) &&
    (!filters.platforms.length || filters.platforms.includes(item.platform)) &&
    (!filters.rhinoVersions.length || filters.rhinoVersions.includes(item.major)) &&
    (!filters.hosts.length || filters.hosts.some((host) => item.hosts.includes(host)))
  );
}

export function updatedAt(pkg: Package, filters: CompatibilityFilters) {
  return pkg.compatibility.find((item) => matches(item, filters))?.releasedAt ?? pkg.releasedAt;
}

export function cardCompatibility(pkg: Package, filters: CompatibilityFilters) {
  const selected = pkg.compatibility.filter((item) => matches(item, filters));
  // Keep the other platforms and versions visible, within the selected release channel.
  const builds = filters.stable
    ? pkg.compatibility.filter((b) => !b.prerelease)
    : pkg.compatibility;
  const options = compatibilityOptions
    .filter(
      ({ value }) =>
        supportsOption(builds, value) || selected.some((item) => supports(item, value)),
    )
    .map((option) => {
      const major = option.value;
      if (typeof major !== "number") return { ...option, inferred: false };
      const scope = { ...filters, rhinoVersions: [major], targeted: false };
      const build =
        selected.find((item) => item.major === major) ??
        builds.find((item) => matches(item, scope)) ??
        builds.find((item) => item.major === major && !item.targetedOnly);
      const inferred = !!build?.inferred;
      return {
        ...option,
        inferred,
        label: option.label + (inferred ? " (inferred)" : " (targeted)"),
      };
    });
  return {
    options,
    versions: [...new Set(selected.map((build) => build.version))],
    prerelease: selected.some((build) => build.prerelease),
  };
}

export function packageMatchesCompatibility(pkg: Package, filters: CompatibilityFilters) {
  const { platforms, rhinoVersions, hosts } = filters;
  // Every selected combination must exist in a single distribution.
  for (const platform of platforms.length ? platforms : [undefined]) {
    for (const version of rhinoVersions.length ? rhinoVersions : [undefined]) {
      for (const host of hosts.length ? hosts : [undefined]) {
        if (
          !pkg.compatibility.some(
            (item) =>
              eligible(item, filters) &&
              (platform === undefined || supports(item, platform)) &&
              (version === undefined || supports(item, version)) &&
              (host === undefined || supports(item, host)),
          )
        )
          return false;
      }
    }
  }
  return true;
}

export function versionLabel(major: number, minor = 0, maxMinor?: number) {
  if (maxMinor === undefined) return "Rhino " + major + (minor ? "." + minor + "+" : "");
  return "Rhino " + major + "." + minor + (minor === maxMinor ? "" : "–" + major + "." + maxMinor);
}
