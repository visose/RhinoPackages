import type { Owner, Package } from "./types";
import type {
  CompatibilityFilters,
  ControlState,
  HostFilter,
  PlatformFilter,
  RhinoVersionFilter,
  Sort,
} from "./query";

export const pageSize = 25;

export interface CatalogResults {
  packages: Package[];
  total: number;
  pageCount: number;
}

export function selectPackages(
  packages: readonly Package[],
  controls: ControlState,
): CatalogResults {
  const selected = packages
    .filter((pkg) => matchesPackage(pkg, controls))
    .toSorted((left, right) => comparePackages(left, right, controls.sort));

  const total = selected.length;
  const start = controls.page * pageSize;
  return {
    packages: selected.slice(start, start + pageSize),
    total,
    pageCount: Math.ceil(total / pageSize),
  };
}

export function collectOwners(packages: readonly Package[]): Owner[] {
  const owners = new Map<number, Owner>();
  for (const pkg of packages) {
    for (const owner of pkg.owners) owners.set(owner.id, owner);
  }
  return [...owners.values()].toSorted((left, right) => left.name.localeCompare(right.name));
}

export function packageMatchesCompatibility(pkg: Package, filters: CompatibilityFilters): boolean {
  const platforms: readonly (PlatformFilter | undefined)[] =
    filters.platforms.length === 0 ? [undefined] : filters.platforms;
  const versions: readonly (RhinoVersionFilter | undefined)[] =
    filters.rhinoVersions.length === 0 ? [undefined] : filters.rhinoVersions;
  const hosts: readonly (HostFilter | undefined)[] =
    filters.hosts.length === 0 ? [undefined] : filters.hosts;

  for (const platform of platforms) {
    for (const version of versions) {
      for (const host of hosts) {
        const supported = pkg.compatibility.some(
          (item) =>
            (platform === undefined || item.platform === platform || item.platform === "any") &&
            (version === undefined || matchesRhinoVersion(item, version)) &&
            (host === undefined || item.hosts.includes(host)),
        );
        if (!supported) return false;
      }
    }
  }
  return true;
}

function matchesRhinoVersion(item: Package["compatibility"][number], major: number): boolean {
  return item.rhinoVersion.major === major || item.rhinoVersion.raw.toLowerCase() === "any";
}

function matchesPackage(pkg: Package, controls: ControlState): boolean {
  if (controls.owner !== undefined && !pkg.owners.some((owner) => owner.id === controls.owner)) {
    return false;
  }

  const search = controls.search.trim().toLowerCase();
  if (search !== "") {
    const searchable = [pkg.id, pkg.authors, pkg.description, ...pkg.keywords]
      .join("\n")
      .toLowerCase();
    if (!searchable.includes(search)) return false;
  }

  return packageMatchesCompatibility(pkg, controls);
}

function comparePackages(left: Package, right: Package, sort: Sort): number {
  if (sort === "updated") {
    const byDate = Date.parse(right.sourceUpdatedAt) - Date.parse(left.sourceUpdatedAt);
    return byDate === 0 ? left.id.localeCompare(right.id) : byDate;
  }

  const byDownloads = right.downloads - left.downloads;
  return byDownloads === 0 ? left.id.localeCompare(right.id) : byDownloads;
}
