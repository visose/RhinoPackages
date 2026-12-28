import {
  hostValues,
  platformValues,
  rhinoVersionValues,
  type Host,
  type Platform,
  type RhinoVersion,
} from "./types";

export type Sort = "downloads" | "updated" | "added" | "weekly" | "relevance";

export interface CompatibilityFilters {
  platforms: readonly Platform[];
  rhinoVersions: readonly RhinoVersion[];
  hosts: readonly Host[];
  targeted?: boolean;
  stable?: boolean;
}

export interface Filters extends CompatibilityFilters {
  owner: number | undefined;
}

export interface ControlState extends Filters {
  search: string;
  sort?: Exclude<Sort, "relevance">;
  page: number;
}

export const emptyFilters: Filters = {
  owner: undefined,
  platforms: [],
  rhinoVersions: [],
  hosts: [],
  targeted: undefined,
  stable: undefined,
};

export const defaultControls: ControlState = {
  ...emptyFilters,
  search: "",
  sort: undefined,
  page: 0,
};

export function sortFor(controls: ControlState, weekly: boolean): Sort {
  if (controls.sort) return controls.sort;
  if (controls.search.trim()) return "relevance";
  return weekly ? "weekly" : "downloads";
}

export function readSort(value: string | null, weekly: boolean) {
  if (value === "downloads" || value === "updated" || value === "added") return value;
  if (weekly && value === "weekly") return value;
  return undefined;
}

export function parseControls(params: URLSearchParams, weekly = false): ControlState {
  return {
    owner: parseNonNegativeInteger(params.get("owner")),
    search: params.get("search") ?? "",
    platforms: platformValues.filter((v) => params.has("platform", v)),
    rhinoVersions: rhinoVersionValues.filter((v) => params.has("rhino", String(v))),
    hosts: hostValues.filter((v) => params.has("host", v)),
    sort: readSort(params.get("sort"), weekly),
    stable: params.get("stable") === "1" || undefined,
    targeted: params.get("targeted") === "1" || undefined,
    page: parseNonNegativeInteger(params.get("page")) ?? 0,
  };
}

function queryParams(controls: ControlState) {
  const params = new URLSearchParams();
  if (controls.owner !== undefined) params.set("owner", controls.owner.toString());
  if (controls.search !== "") params.set("search", controls.search);
  for (const platform of controls.platforms) params.append("platform", platform);
  for (const version of controls.rhinoVersions) params.append("rhino", version.toString());
  for (const host of controls.hosts) params.append("host", host);
  if (controls.stable) params.set("stable", "1");
  if (controls.targeted) params.set("targeted", "1");
  if (controls.sort) params.set("sort", controls.sort);
  if (controls.page !== 0) params.set("page", controls.page.toString());
  return params;
}

export function controlsToQuery(controls: ControlState): string {
  const query = queryParams(controls).toString();
  return query === "" ? "" : `?${query}`;
}

export function toggleFilter<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function parseNonNegativeInteger(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

export function savedFilters({ platforms, rhinoVersions, targeted }: CompatibilityFilters) {
  return queryParams({ ...defaultControls, platforms, rhinoVersions, targeted });
}

export const controlKeys = [
  "owner",
  "search",
  "platform",
  "rhino",
  "host",
  "stable",
  "targeted",
  "sort",
  "page",
];

export function initialQuery(search: string, saved: string) {
  const query = new URLSearchParams(search);
  if (!saved || controlKeys.some((key) => query.has(key))) return query;
  const filters = savedFilters(parseControls(new URLSearchParams(saved)));
  for (const [key, value] of filters) query.append(key, value);
  return query;
}
