import { packageMatchesCompatibility, updatedAt } from "./compatibility";
import type { Package } from "./types";
import { sortFor, type ControlState, type Sort } from "./query";

export const pageSize = 30;

export interface CatalogResults {
  sort: Sort;
  packages: Package[];
  total: number;
  page: number;
  suggestion?: string;
}

function matchesFilters(pkg: Package, controls: ControlState) {
  if (controls.owner !== undefined && !pkg.owners.some((owner) => owner.id === controls.owner))
    return false;
  if (controls.stable && pkg.prerelease) return false;
  const checkCompatibility =
    controls.platforms.length ||
    controls.rhinoVersions.length ||
    controls.hosts.length ||
    controls.targeted;
  return !checkCompatibility || packageMatchesCompatibility(pkg, controls);
}

function matchingPackages(packages: readonly Package[], controls: ControlState) {
  const search = searchKey(controls.search.trim());
  const compact = compactName(search);
  const words = search.split(/\s+/).map((word) => ({ word, key: compactName(word) }));
  const selected = [];
  for (const pkg of packages) {
    if (!matchesFilters(pkg, controls)) continue;
    const rank = search ? searchRank(pkg, search, compact, words) : 0;
    if (rank !== undefined) selected.push({ pkg, rank });
  }
  return selected;
}

export function countPackages(packages: readonly Package[], controls: ControlState) {
  return matchingPackages(packages, controls).length;
}

function order(pkg: Package, sort: Sort, controls: ControlState) {
  switch (sort) {
    case "updated":
      return updatedAt(pkg, controls);
    case "added":
      return pkg.addedAt;
    case "weekly":
      return pkg.weekly ?? -1;
    default:
      return pkg.downloads;
  }
}

export function rankPackages(packages: readonly Package[], controls: ControlState, weekly = false) {
  const sort = sortFor(controls, weekly);
  const selected = matchingPackages(packages, controls);
  selected.sort((a, b) => {
    if (sort === "relevance" && a.rank !== b.rank) return a.rank - b.rank;
    return (
      order(b.pkg, sort, controls) - order(a.pkg, sort, controls) ||
      b.pkg.downloads - a.pkg.downloads ||
      a.pkg.id.localeCompare(b.pkg.id, "en")
    );
  });
  return { sort, selected };
}

export function selectPackages(
  packages: readonly Package[],
  controls: ControlState,
  weekly = false,
): CatalogResults {
  const { sort, selected } = rankPackages(packages, controls, weekly);
  const total = selected.length;
  const pageCount = Math.ceil(total / pageSize);
  const page = Math.min(controls.page, Math.max(0, pageCount - 1));
  return {
    sort,
    packages: selected.slice(0, (page + 1) * pageSize).map((item) => item.pkg),
    total,
    page,
    suggestion: total === 0 ? suggestPackage(packages, controls) : undefined,
  };
}

export function searchKey(value: string) {
  const lower = value.toLowerCase();
  if (/^\p{ASCII}*$/u.test(lower)) return lower;
  // Strip accents from Latin letters without removing meaningful marks in other scripts.
  return lower
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC");
}

function compactName(value: string) {
  return value.replace(/[\s._-]/g, "");
}

function searchText(pkg: Package) {
  const name = pkg.id.toLowerCase();
  const keywords = pkg.keywords.map(searchKey);
  const details = [
    name,
    searchKey(pkg.authors),
    ...pkg.owners.map((owner) => searchKey(owner.name)),
    ...keywords,
  ];
  return {
    name,
    id: compactName(name),
    keywords: keywords.map(compactName),
    details: details.join("\n"),
    description: searchKey(pkg.description),
  };
}

// A catalog refresh replaces the package objects, releasing the previous index.
const searchIndex = new WeakMap<Package, ReturnType<typeof searchText>>();

function indexedText(pkg: Package) {
  let text = searchIndex.get(pkg);
  if (!text) {
    text = searchText(pkg);
    searchIndex.set(pkg, text);
  }
  return text;
}

function searchRank(
  pkg: Package,
  search: string,
  compact: string,
  words: { word: string; key: string }[],
) {
  const { name, id, keywords, details, description } = indexedText(pkg);
  if (name === search) return 0;
  if (compact) {
    if (id === compact) return 1;
    // "UR-Tools" is a better match for UR than an exact tag, but "Urbano" isn't.
    const prefix = id.startsWith(compact);
    if (prefix && (compact.length > 2 || name.split(/[._-]/, 1)[0] === compact)) return 2;
    if (keywords.includes(compact)) return 3;
    if (prefix) return 4;
    if (id.includes(compact)) return 5;
  }
  let rank = 6;
  for (const { word, key } of words) {
    if (details.includes(word) || (key && (id === key || keywords.includes(key)))) continue;
    if (!description.includes(word)) return undefined;
    rank = 7;
  }
  return rank;
}

function suggestPackage(packages: readonly Package[], controls: ControlState) {
  const query = compactName(searchKey(controls.search));
  if (query.length < 3) return;
  let best: Package | undefined;
  for (const pkg of packages) {
    if (best && best.downloads >= pkg.downloads) continue;
    if (matchesFilters(pkg, controls) && oneEditApart(query, indexedText(pkg).id)) best = pkg;
  }
  return best?.id;
}

function oneEditApart(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (i === a.length) return false;
  if (a.slice(i + 1) === b.slice(i + 1)) return true;
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}
