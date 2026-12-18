import { rhinoOptions, supportsOption } from "./compatibility";
import { isNewPackage } from "./format";
import type { Catalog } from "./types";

export function catalogStatistics({ packages, fetchedAt }: Catalog) {
  const now = Date.parse(fetchedAt);
  let recent = 0;
  let downloads = 0;
  let weekly: number | undefined = 0;
  const types = { "Rhino only": 0, "Grasshopper only": 0, Both: 0, "Other or undetected": 0 };
  const platforms = { both: 0, windows: 0, macos: 0, unknown: 0 };
  for (const pkg of packages) {
    if (isNewPackage(pkg.addedAt, now)) recent++;
    downloads += pkg.downloads;
    if (pkg.weekly === undefined) weekly = undefined;
    else if (weekly !== undefined) weekly += pkg.weekly;

    const rhino = supportsOption(pkg.compatibility, "rhino");
    const grasshopper = supportsOption(pkg.compatibility, "grasshopper");
    if (rhino && grasshopper) types.Both++;
    else if (rhino) types["Rhino only"]++;
    else if (grasshopper) types["Grasshopper only"]++;
    else types["Other or undetected"]++;

    const windows = supportsOption(pkg.compatibility, "windows");
    const macos = supportsOption(pkg.compatibility, "macos");
    if (windows && macos) platforms.both++;
    else if (windows) platforms.windows++;
    else if (macos) platforms.macos++;
    else platforms.unknown++;
  }
  const versions = rhinoOptions.map(({ value, label }) => ({
    label,
    value,
    count: packages.filter((pkg) => supportsOption(pkg.compatibility, value)).length,
    targeted: packages.filter((pkg) =>
      pkg.compatibility.some((item) => item.major === value && !item.inferred),
    ).length,
    href: "/?rhino=" + value,
  }));
  return {
    recent,
    downloads,
    weekly,
    types: Object.entries(types).map(([label, count]) => ({ label, count })),
    versions,
    platforms,
  };
}
