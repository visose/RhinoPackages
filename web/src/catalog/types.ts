export type Platform = "windows" | "macos" | "any" | "unknown";
export type Host = "rhino" | "grasshopper" | "unknown";
export type PackageStatus = "current" | "stale";

export interface RhinoVersion {
  raw: string;
  major?: number;
}

export interface Compatibility {
  platform: Platform;
  platformRaw: string;
  rhinoVersion: RhinoVersion;
  hosts: Host[];
}

export interface Owner {
  id: number;
  name: string;
}

export interface Package {
  id: string;
  version: string;
  releasedAt: string;
  sourceUpdatedAt: string;
  authors: string;
  owners: Owner[];
  downloads: number;
  iconUrl?: string;
  homepageUrl?: string;
  description: string;
  keywords: string[];
  prerelease: boolean;
  status: PackageStatus;
  compatibility: Compatibility[];
}

export interface Catalog {
  schemaVersion: 2;
  fetchedAt: string;
  packages: Package[];
}
