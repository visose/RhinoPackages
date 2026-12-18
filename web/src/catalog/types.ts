export const platformValues = ["windows", "macos"] as const;
export const rhinoVersionValues = [7, 8, 9] as const;
export const hostValues = ["rhino", "grasshopper"] as const;

export type Platform = (typeof platformValues)[number];
export type RhinoVersion = (typeof rhinoVersionValues)[number];
export type Host = (typeof hostValues)[number];

export interface Compatibility {
  platform: Platform;
  major: RhinoVersion;
  inferred?: boolean;
  targetedOnly?: boolean;
  hosts: (Host | "unknown")[];
  version: string;
  releasedAt?: number;
  prerelease?: boolean;
}

export interface Owner {
  id: number;
  name: string;
}

export interface Package {
  id: string;
  version: string;
  releasedAt: number;
  authors: string;
  owners: Owner[];
  downloads: number;
  iconUrl?: string;
  addedAt: number;
  weekly?: number;
  description: string;
  keywords: string[];
  prerelease: boolean;
  status: "current" | "stale";
  compatibility: Compatibility[];
}

export interface Catalog {
  weekly: boolean;
  fetchedAt: string;
  packages: Package[];
}
