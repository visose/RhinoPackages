import { readFileSync } from "node:fs";
import { parseCatalog, summarize } from "./catalog/parse";
import { publisherIndex } from "./catalog/publishers";
import { descriptionHtml, plainDescription } from "./catalog/content";
import type { Catalog, Package } from "./catalog/types";

export const raw = readFileSync("../artifacts/catalog.json", "utf8");
export const catalog = parseCatalog(JSON.parse(raw));
export const entries = catalog.packages.map((pkg) => {
  const about = descriptionHtml(pkg.description).trim();
  const summary = summarize({ ...pkg, description: plainDescription(about) });
  return { pkg, about, summary };
});
const packages = entries.map((entry) => entry.summary);
export const index: Catalog = {
  fetchedAt: catalog.fetchedAt,
  weekly: packages.some((pkg) => pkg.weekly !== undefined),
  packages,
};

function append<K, V>(groups: Map<K, V[]>, key: K, value: V) {
  const group = groups.get(key);
  if (group) group.push(value);
  else groups.set(key, [value]);
}

export const publishers = publisherIndex(packages);
const byKeyword = new Map<string, Package[]>();
for (const pkg of packages) {
  for (const keyword of pkg.keywords) append(byKeyword, keyword.toLowerCase(), pkg);
}

export function moreFromPublisher(pkg: Package) {
  const others = new Set(
    pkg.owners.flatMap((o) => publishers.accounts.get(o.id)?.published.slice(0, 5) ?? []),
  );
  others.delete(pkg);
  return [...others].sort((a, b) => b.downloads - a.downloads).slice(0, 4);
}

export function relatedPackages(pkg: Package) {
  const shared = new Map<Package, string[]>();
  for (const keyword of pkg.keywords) {
    const group = byKeyword.get(keyword.toLowerCase());
    if (!group || group.length > 20) continue;
    for (const other of group) {
      if (other.id === pkg.id || other.owners.some((o) => pkg.owners.some((p) => p.id === o.id)))
        continue;
      append(shared, other, keyword);
    }
  }
  return [...shared]
    .filter(([, tags]) => tags.length >= 3)
    .sort(([a, x], [b, y]) => y.length - x.length || b.downloads - a.downloads)
    .slice(0, 3);
}
