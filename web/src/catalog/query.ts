export type PlatformFilter = "windows" | "macos";
export const rhinoVersionValues = [7, 8, 9] as const;
export type RhinoVersionFilter = (typeof rhinoVersionValues)[number];
export type HostFilter = "rhino" | "grasshopper";
export type Sort = "downloads" | "updated";

export interface CompatibilityFilters {
  platforms: readonly PlatformFilter[];
  rhinoVersions: readonly RhinoVersionFilter[];
  hosts: readonly HostFilter[];
}

export interface ControlState extends CompatibilityFilters {
  owner: number | undefined;
  search: string;
  sort: Sort;
  page: number;
}

export const defaultControls: ControlState = {
  owner: undefined,
  search: "",
  platforms: [],
  rhinoVersions: [],
  hosts: [],
  sort: "downloads",
  page: 0,
};

const platformValues = ["windows", "macos"] as const;
const hostValues = ["rhino", "grasshopper"] as const;

export function parseControls(params: URLSearchParams): ControlState {
  const rawSort = params.get("sort");
  return {
    owner: parseNonNegativeInteger(params.get("owner")),
    search: params.get("search") ?? "",
    platforms: readStrings(params, "platform", platformValues),
    rhinoVersions: readNumbers(params, "rhino", rhinoVersionValues),
    hosts: readStrings(params, "host", hostValues),
    sort: rawSort === "updated" ? "updated" : "downloads",
    page: parseNonNegativeInteger(params.get("page")) ?? 0,
  };
}

export function controlsToQuery(controls: ControlState): string {
  const params = new URLSearchParams();
  if (controls.owner !== undefined) params.set("owner", controls.owner.toString());
  if (controls.search !== "") params.set("search", controls.search);
  for (const platform of controls.platforms) params.append("platform", platform);
  for (const version of controls.rhinoVersions) params.append("rhino", version.toString());
  for (const host of controls.hosts) params.append("host", host);
  if (controls.sort !== "downloads") params.set("sort", controls.sort);
  if (controls.page !== 0) params.set("page", controls.page.toString());
  const query = params.toString();
  return query === "" ? "" : `?${query}`;
}

export function toggleFilter<T>(values: readonly T[], value: T, enabled: boolean): T[] {
  if (enabled) return values.includes(value) ? [...values] : [...values, value];
  return values.filter((item) => item !== value);
}

function readStrings<const T extends readonly string[]>(
  params: URLSearchParams,
  key: string,
  allowed: T,
): T[number][] {
  return unique(params.getAll(key).filter((value): value is T[number] => allowed.includes(value)));
}

function readNumbers<const T extends readonly number[]>(
  params: URLSearchParams,
  key: string,
  allowed: T,
): T[number][] {
  const values = params
    .getAll(key)
    .map(Number)
    .filter((value): value is T[number] => allowed.includes(value));
  return unique(values);
}

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

function parseNonNegativeInteger(value: string | null): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : undefined;
}
