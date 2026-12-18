import type { Owner, Package } from "./types";

interface Publisher extends Owner {
  published: Package[];
  credits: Package[];
  downloads: number;
}

export function publisherIndex(packages: readonly Package[]) {
  const accounts = new Map<number, Publisher>();
  const sorted = packages.toSorted((a, b) => b.downloads - a.downloads);
  for (const pkg of sorted) {
    for (const owner of pkg.owners) {
      let account = accounts.get(owner.id);
      if (!account) {
        account = { ...owner, published: [], credits: [], downloads: 0 };
        accounts.set(owner.id, account);
      }
      if (account.published.at(-1) === pkg) continue;
      account.published.push(pkg);
      account.downloads += pkg.downloads;
    }
  }

  // Yak credits are free text, not account IDs. Keep name matches out of account totals.
  const byName = Map.groupBy(accounts.values(), (owner) => owner.name.trim().toLowerCase());
  for (const pkg of sorted) {
    const names = new Set(
      pkg.authors
        .toLowerCase()
        .split(/[,;\n]/)
        .map((name) => name.trim()),
    );
    for (const name of names) {
      if (!name || name === "anonymous" || name === "unknown") continue;
      const matches = byName.get(name);
      if (!matches || matches.some((owner) => pkg.owners.some((o) => o.id === owner.id))) continue;
      for (const account of matches) account.credits.push(pkg);
    }
  }
  return { accounts, byName };
}

export function collectOwners(packages: readonly Package[]): Owner[] {
  const owners = new Map<number, Owner>();
  for (const pkg of packages) {
    for (const owner of pkg.owners) owners.set(owner.id, owner);
  }
  return distinctOwnerLabels([...owners.values()]).sort((left, right) =>
    left.name.localeCompare(right.name),
  );
}

export function distinctOwnerLabels(owners: Owner[]): Owner[] {
  const names = new Map<string, number>();
  for (const owner of owners) {
    const name = owner.name.toLowerCase();
    names.set(name, (names.get(name) ?? 0) + 1);
  }
  return owners.map((owner) =>
    names.get(owner.name.toLowerCase()) === 1
      ? owner
      : { id: owner.id, name: owner.name + " #" + owner.id },
  );
}
