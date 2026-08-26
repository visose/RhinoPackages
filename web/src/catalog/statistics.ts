import type { Catalog } from "./types";

export function catalogStatistics(catalog: Catalog) {
  const numberFormat = new Intl.NumberFormat();
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  let rhinoOnly = 0;
  let grasshopperOnly = 0;
  let both = 0;
  let undetected = 0;

  for (const pkg of catalog.packages) {
    const hasRhino = pkg.compatibility.some((item) => item.hosts.includes("rhino"));
    const hasGrasshopper = pkg.compatibility.some((item) => item.hosts.includes("grasshopper"));

    if (hasRhino && hasGrasshopper) both++;
    else if (hasRhino) rhinoOnly++;
    else if (hasGrasshopper) grasshopperOnly++;
    else undetected++;
  }

  return [
    {
      label: "Yak registry fetched",
      value: dateFormat.format(new Date(catalog.fetchedAt)),
    },
    { label: "Packages listed", value: numberFormat.format(catalog.packages.length) },
    { label: "Rhino-only packages", value: numberFormat.format(rhinoOnly) },
    { label: "Grasshopper-only packages", value: numberFormat.format(grasshopperOnly) },
    { label: "Rhino and Grasshopper packages", value: numberFormat.format(both) },
    { label: "Other or undetected packages", value: numberFormat.format(undetected) },
  ];
}

export function isCatalogStale(catalog: Catalog): boolean {
  return Date.now() - Date.parse(catalog.fetchedAt) > 12 * 60 * 60 * 1000;
}
