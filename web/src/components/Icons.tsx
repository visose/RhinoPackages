import artwork from "./icons.svg?url&no-inline";
import type { Package } from "../catalog/types";
import type { CompatibilityValue } from "../catalog/compatibility";

export type IconName =
  | "moon"
  | "sun"
  | "help"
  | "packages"
  | "book"
  | "lock"
  | "stats"
  | "info"
  | "calendar"
  | "tag"
  | "target"
  | "publisher"
  | "sort"
  | "reset"
  | "layers"
  | "clock"
  | "device"
  | "up"
  | "search"
  | "close"
  | "down"
  | "right"
  | "left"
  | "share"
  | "copy"
  | "external"
  | "filters";

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className ? "icon " + className : "icon"}
      viewBox="0 0 24 24"
    >
      <use href={artwork + "#" + name} />
    </svg>
  );
}

export function CompatibilityIcon({
  value,
  separated,
  inferred,
  title,
}: {
  value: CompatibilityValue;
  separated?: boolean;
  inferred?: boolean;
  title?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className="compatibility"
      title={title}
      data-icon={inferred ? "inferred-" + value : value}
      data-separated={separated || undefined}
    />
  );
}

// Match the same package name fragments as Rhino's Package Manager.
const specialIcons = [
  "plankton",
  "metahopper",
  "iris",
  "imaging",
  "Weaver",
  "GhShaderNodes",
  "icosphere",
  "Paneling",
];

export function PackageIcon({ pkg }: { pkg: Pick<Package, "id" | "iconUrl"> }) {
  const icon = specialIcons.find((name) => pkg.id.includes(name)) ?? "default";
  const fallback = "/icons/special/" + icon + ".png";
  return (
    <img
      className="package-icon size-8 shrink-0 rounded-md object-scale-down"
      width="32"
      height="32"
      decoding="async"
      loading="lazy"
      src={pkg.iconUrl ?? fallback}
      alt=""
      data-fallback={pkg.iconUrl ? fallback : undefined}
      referrerPolicy="no-referrer"
    />
  );
}
