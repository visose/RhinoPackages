import { packageMatchesCompatibility, pageSize, type CatalogResults } from "../../catalog/filter";
import { rhinoVersionValues, type CompatibilityFilters } from "../../catalog/query";
import type { Compatibility, Package } from "../../catalog/types";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  DownloadIcon,
  UserIcon,
} from "../shared/Icons";

interface PackageListProps {
  results: CatalogResults;
  page: number;
  onPage: (page: number) => void;
  onOwner: (owner: number) => void;
  onReset: () => void;
}

const rhinoVersionIcons = rhinoVersionValues.map(
  (version) =>
    [{ rhinoVersions: [version] }, `/icons/rhino${version}.png`, `Rhino ${version}`] as const,
);

const compatibilityIcons = [
  [{ platforms: ["windows"] }, "/icons/win.svg", "Windows"],
  [{ platforms: ["macos"] }, "/icons/mac.svg", "macOS"],
  ...rhinoVersionIcons,
  [{ hosts: ["rhino"] }, "/icons/rhp.png", "Rhino plugin"],
  [{ hosts: ["grasshopper"] }, "/icons/gha.png", "Grasshopper plugin"],
] as const;

const releaseDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

const defaultPackageIcon = "/icons/special/default.png";
const specialPackageIcons = [
  ["plankton", "/icons/special/plankton.png"],
  ["kangaroo", defaultPackageIcon],
  ["metahopper", "/icons/special/metahopper.png"],
  ["iris", "/icons/special/iris.png"],
  ["imaging", "/icons/special/imaging.png"],
  ["Weaver", "/icons/special/Weaver.png"],
  ["GhShaderNodes", "/icons/special/GhShaderNodes.png"],
  ["icosphere", "/icons/special/icosphere.png"],
  ["waterman", defaultPackageIcon],
  ["Paneling", "/icons/special/Paneling.png"],
] as const;

export function PackageList({ results, page, onPage, onOwner, onReset }: PackageListProps) {
  if (results.total === 0) {
    return (
      <section className="shadow-card rounded-lg border border-gray-200 bg-white px-6 py-16 text-center">
        <h2 className="font-semibold text-gray-950">No packages match these filters</h2>
        <p className="mt-2 text-sm text-gray-600">Try a broader search or reset all filters.</p>
        <button
          type="button"
          onClick={onReset}
          className="mt-5 text-sm font-semibold text-gray-900 underline"
        >
          Reset filters
        </button>
      </section>
    );
  }

  return (
    <div>
      <p className="mb-3 text-sm text-gray-500" aria-live="polite">
        {results.total.toLocaleString()} {results.total === 1 ? "package" : "packages"}
      </p>
      <ul className="shadow-card divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white px-5 sm:px-7">
        {results.packages.map((pkg) => (
          <PackageCard key={pkg.id} pkg={pkg} onOwner={onOwner} />
        ))}
      </ul>
      <Pagination results={results} page={page} onPage={onPage} />
    </div>
  );
}

function PackageCard({ pkg, onOwner }: { pkg: Package; onOwner: (owner: number) => void }) {
  const homepage = pkg.homepageUrl;
  const fallbackIcon =
    specialPackageIcons.find(([name]) => pkg.id.includes(name))?.[1] ?? defaultPackageIcon;
  const icon = pkg.iconUrl ?? fallbackIcon;
  const released = releaseDateFormat.format(new Date(pkg.releasedAt));
  const uncommonCompatibility = compatibilityLabels(pkg.compatibility);

  return (
    <li className="py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-3">
          <img
            className="h-9 w-9 shrink-0 rounded object-contain"
            src={icon}
            alt=""
            onError={(event) => {
              if (event.currentTarget.src.endsWith(defaultPackageIcon)) return;
              if (event.currentTarget.src.endsWith(fallbackIcon)) {
                event.currentTarget.src = defaultPackageIcon;
              } else {
                event.currentTarget.src = fallbackIcon;
              }
            }}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <h2 className="font-semibold text-gray-950">
                {homepage === undefined ? (
                  pkg.id
                ) : (
                  <a href={homepage} target="_blank" rel="noreferrer" className="hover:underline">
                    {pkg.id}
                  </a>
                )}
              </h2>
              <span className="text-xs text-gray-500">{pkg.version}</span>
              {pkg.prerelease && <Badge tone="warning">prerelease</Badge>}
              {pkg.status === "stale" && <Badge tone="danger">stale</Badge>}
            </div>
            <div className="mt-1 flex items-start gap-1 text-xs text-gray-600">
              <UserIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
              <div className="flex flex-wrap gap-x-1">
                {pkg.owners.length === 0 ? (
                  <span>{pkg.authors || "Unknown author"}</span>
                ) : (
                  pkg.owners.map((owner) => (
                    <button
                      type="button"
                      onClick={() => onOwner(owner.id)}
                      key={owner.id}
                      className="cursor-pointer underline hover:text-gray-950"
                    >
                      {owner.name}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-start justify-between gap-5 sm:justify-end">
          <CompatibilityIcons pkg={pkg} />
          <div className="space-y-1 text-xs text-gray-500">
            <div className="flex items-center justify-end gap-1.5" title="Downloads">
              <DownloadIcon className="h-3.5 w-3.5" />
              <span>{pkg.downloads.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-end gap-1.5" title="Latest release">
              <CalendarIcon className="h-3.5 w-3.5" />
              <time dateTime={pkg.releasedAt}>{released}</time>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-6">
        <p className="min-w-0 flex-1 text-sm leading-6 [overflow-wrap:anywhere] whitespace-pre-line text-gray-700">
          {pkg.description || "No description supplied."}
        </p>
        <a
          href={`rhino://package/search?name=${encodeURIComponent(pkg.id)}`}
          className="flex shrink-0 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-50"
        >
          <DownloadIcon />
          Install
        </a>
      </div>

      {(pkg.keywords.length > 0 || uncommonCompatibility.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {pkg.keywords.map((keyword) => (
            <span
              key={keyword}
              className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600"
            >
              {keyword}
            </span>
          ))}
          {uncommonCompatibility.map((value) => (
            <span
              key={value}
              className="rounded-full border border-dashed border-gray-300 px-2 py-1 text-xs text-gray-600"
            >
              {value}
            </span>
          ))}
        </div>
      )}
    </li>
  );
}

function Pagination({
  results,
  page,
  onPage,
}: {
  results: CatalogResults;
  page: number;
  onPage: (page: number) => void;
}) {
  if (results.pageCount <= 1 && page === 0) return null;
  const first = Math.min(page * pageSize + 1, results.total);
  const last = Math.min((page + 1) * pageSize, results.total);

  return (
    <nav className="mt-5 flex items-center justify-between" aria-label="Package pages">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
        className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-gray-950 disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ArrowLeftIcon />
        Previous
      </button>
      <span className="text-xs text-gray-500">
        {first.toLocaleString()}–{last.toLocaleString()} of {results.total.toLocaleString()}
      </span>
      <button
        type="button"
        disabled={page + 1 >= results.pageCount}
        onClick={() => onPage(page + 1)}
        className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-gray-950 disabled:cursor-not-allowed disabled:opacity-30"
      >
        Next
        <ArrowRightIcon />
      </button>
    </nav>
  );
}

function CompatibilityIcons({ pkg }: { pkg: Package }) {
  return (
    <div className="flex items-center gap-1" aria-label="Compatibility">
      {compatibilityIcons.map(([selection, source, label]) => {
        const filters: CompatibilityFilters = {
          platforms: [],
          rhinoVersions: [],
          hosts: [],
          ...selection,
        };
        const supported = packageMatchesCompatibility(pkg, filters);
        return (
          <img
            key={label}
            src={source}
            alt={supported ? label : ""}
            title={supported ? label : undefined}
            className={supported ? "h-5 w-5 object-contain" : "h-5 w-5 object-contain opacity-10"}
          />
        );
      })}
    </div>
  );
}

function Badge({ children, tone }: { children: string; tone: "warning" | "danger" }) {
  const classes =
    tone === "warning"
      ? "bg-amber-50 text-amber-800 ring-amber-600/20"
      : "bg-red-50 text-red-800 ring-red-600/20";
  return (
    <span
      className={`${classes} rounded-full px-2 py-0.5 text-[0.65rem] font-semibold ring-1 ring-inset`}
    >
      {children}
    </span>
  );
}

function compatibilityLabels(compatibility: readonly Compatibility[]): string[] {
  const labels = new Set<string>();
  for (const item of compatibility) {
    if (item.platform === "unknown") labels.add(`Platform: ${item.platformRaw}`);
    if (item.hosts.includes("unknown")) labels.add("Package type not detected");
  }
  return [...labels];
}
